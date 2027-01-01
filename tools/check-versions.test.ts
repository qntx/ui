import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vite-plus/test";

import { checkVersions } from "./check-versions.ts";

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

function fixture(files: Record<string, object>): string {
  const root = mkdtempSync(join(tmpdir(), "versions-fixture-"));
  roots.push(root);
  for (const [path, manifest] of Object.entries(files)) {
    const file = join(root, path);
    mkdirSync(join(file, ".."), { recursive: true });
    writeFileSync(file, JSON.stringify(manifest));
  }
  return root;
}

const workspace = (rootManifest: object, tokens: object, ui: object): Record<string, object> => ({
  "package.json": {
    name: "root",
    private: true,
    workspaces: ["packages/*"],
    ...rootManifest,
  },
  "packages/ui-tokens/package.json": {
    name: "@qntx/ui-tokens",
    version: "0.0.0",
    publishConfig: {},
    ...tokens,
  },
  "packages/ui/package.json": {
    name: "@qntx/ui",
    version: "0.0.0",
    publishConfig: {},
    ...ui,
  },
});

describe("checkVersions", () => {
  it("accepts exact pins with matching peer floors", () => {
    const root = fixture(
      workspace(
        {},
        {},
        {
          dependencies: { exact: "1.2.3" },
          peerDependencies: { exact: "^1.2.3" },
          devDependencies: { exact: "1.2.3" },
        },
      ),
    );
    expect(checkVersions(root)).toStrictEqual([]);
  });

  it("4a: rejects a caret range in a package dependency", () => {
    const root = fixture(workspace({}, {}, { dependencies: { exact: "^1.2.3" } }));
    expect(checkVersions(root).join("\n")).toContain("not an exact version");
  });

  it("rejects the workspace protocol in a publishable package dependency", () => {
    const root = fixture(workspace({}, {}, { dependencies: { "@qntx/ui-tokens": "workspace:*" } }));
    expect(checkVersions(root).join("\n")).toContain("must not use the workspace protocol");
  });

  it("accepts the workspace protocol in a private workspace package", () => {
    const root = fixture({
      ...workspace({ workspaces: ["packages/*", "apps/*"] }, {}, {}),
      "apps/gallery/package.json": {
        name: "@qntx/gallery",
        version: "0.0.0",
        private: true,
        dependencies: { "@qntx/ui": "workspace:*" },
      },
    });
    expect(checkVersions(root)).toStrictEqual([]);
  });

  it("rejects an internal publishable dependency that drifts from lockstep", () => {
    const root = fixture(
      workspace(
        {},
        { version: "0.1.0" },
        { version: "0.1.0", dependencies: { "@qntx/ui-tokens": "0.0.0" } },
      ),
    );
    expect(checkVersions(root).join("\n")).toContain("must be the lockstep version 0.1.0");
  });

  it("accepts a next prerelease in lockstep with its internal dependency", () => {
    const root = fixture(
      workspace(
        {},
        { version: "0.2.0-next.1" },
        { version: "0.2.0-next.1", dependencies: { "@qntx/ui-tokens": "0.2.0-next.1" } },
      ),
    );
    expect(checkVersions(root)).toStrictEqual([]);
  });

  it("rejects a non-next prerelease as a publishable lockstep version", () => {
    const root = fixture(
      workspace(
        {},
        { version: "0.2.0-rc.1" },
        { version: "0.2.0-rc.1", dependencies: { "@qntx/ui-tokens": "0.2.0-rc.1" } },
      ),
    );
    expect(checkVersions(root).join("\n")).toContain("must be exactly X.Y.Z or X.Y.Z-next.N");
  });

  it("rejects a next prerelease with a leading-zero numeric identifier", () => {
    const root = fixture(workspace({}, { version: "0.2.0-next.01" }, { version: "0.2.0-next.01" }));
    expect(checkVersions(root).join("\n")).toContain("must be exactly X.Y.Z or X.Y.Z-next.N");
  });

  it("5b: rejects a peer floor below the dev pin", () => {
    const root = fixture(
      workspace(
        {},
        {},
        {
          peerDependencies: { exact: "^1.2.3" },
          devDependencies: { exact: "1.2.4" },
        },
      ),
    );
    expect(checkVersions(root).join("\n")).toContain("floor 1.2.3");
  });

  it("5a: rejects two versions of one dependency and names both manifests", () => {
    const root = fixture(
      workspace(
        { devDependencies: { typescript: "7.0.2" } },
        { devDependencies: { typescript: "7.0.1" } },
        {},
      ),
    );
    const errors = checkVersions(root).join("\n");
    expect(errors).toContain("package.json");
    expect(errors).toContain("packages/ui-tokens/package.json");
    expect(errors).toContain("typescript");
  });

  it("x5: rejects a range in an npm alias target", () => {
    const root = fixture(
      workspace(
        {
          devDependencies: { vite: "npm:@voidzero-dev/vite-plus-core@^8.3.8001" },
        },
        {},
        {},
      ),
    );
    expect(checkVersions(root).join("\n")).toContain("not an exact version");
  });

  it("treats an npm alias target and a real package under one key as different identities", () => {
    const root = fixture({
      ...workspace(
        {
          devDependencies: { vite: "npm:@voidzero-dev/vite-plus-core@8.3.8001" },
        },
        {},
        {},
      ),
      "tests/consumer/vite/package.json": {
        name: "fixture",
        private: true,
        devDependencies: { vite: "8.3.8" },
      },
    });
    expect(checkVersions(root)).toStrictEqual([]);
  });

  it("rejects two aliases to one target at different versions", () => {
    const root = fixture(
      workspace(
        {
          devDependencies: {
            vite: "npm:@voidzero-dev/vite-plus-core@8.3.8001",
            "vite-copy": "npm:@voidzero-dev/vite-plus-core@8.3.8000",
          },
        },
        {},
        {},
      ),
    );
    const errors = checkVersions(root).join("\n");
    expect(errors).toContain("@voidzero-dev/vite-plus-core");
    expect(errors).toContain("devDependencies.vite@");
    expect(errors).toContain("devDependencies.vite-copy@");
  });

  it("rejects a caret range in a consumer fixture manifest", () => {
    const root = fixture({
      ...workspace({}, {}, {}),
      "tests/consumer/vite/package.json": {
        name: "fixture",
        private: true,
        dependencies: { react: "^19.3.0" },
      },
    });
    expect(checkVersions(root).join("\n")).toContain("tests/consumer/vite/package.json");
  });

  it("accepts the fixture packed-tarball file form", () => {
    const root = fixture({
      ...workspace({}, {}, {}),
      "tests/consumer/vite/package.json": {
        name: "fixture",
        private: true,
        dependencies: {
          "@qntx/ui": "file:../packs/qntx-ui-0.0.0.tgz",
          "@qntx/ui-tokens": "file:../packs/qntx-ui-tokens-0.0.0.tgz",
        },
      },
    });
    expect(checkVersions(root)).toStrictEqual([]);
  });

  it("accepts a next prerelease in the fixture packed-tarball file form", () => {
    const root = fixture({
      ...workspace({}, {}, {}),
      "tests/consumer/vite/package.json": {
        name: "fixture",
        private: true,
        dependencies: {
          "@qntx/ui": "file:../packs/qntx-ui-0.2.0-next.1.tgz",
          "@qntx/ui-tokens": "file:../packs/qntx-ui-tokens-0.2.0-next.1.tgz",
        },
      },
    });
    expect(checkVersions(root)).toStrictEqual([]);
  });

  it("rejects a publishable workspace version that drifts in bun.lock", () => {
    const root = fixture({
      ...workspace({}, { version: "0.1.0" }, { version: "0.1.0" }),
      "bun.lock": {
        workspaces: {
          "packages/ui-tokens": { version: "0.0.0" },
          "packages/ui": { version: "0.1.0" },
        },
      },
    });
    expect(checkVersions(root).join("\n")).toContain(
      "bun.lock: workspaces.packages/ui-tokens has version 0.0.0, expected 0.1.0",
    );
  });

  it("accepts the three-package lockstep workspace with exact optional @qntx/ui-emoji peer", () => {
    const root = fixture({
      ...workspace(
        {},
        { version: "0.2.0-next.3" },
        {
          version: "0.2.0-next.3",
          dependencies: { "@qntx/ui-tokens": "0.2.0-next.3" },
          devDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
          peerDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
          peerDependenciesMeta: { "@qntx/ui-emoji": { optional: true } },
        },
      ),
      "packages/ui-emoji/package.json": {
        name: "@qntx/ui-emoji",
        version: "0.2.0-next.3",
        publishConfig: {},
      },
    });
    expect(checkVersions(root)).toStrictEqual([]);
  });

  it("rejects @qntx/ui-emoji version drift from lockstep", () => {
    const root = fixture({
      ...workspace(
        {},
        { version: "0.2.0-next.3" },
        {
          version: "0.2.0-next.3",
          dependencies: { "@qntx/ui-tokens": "0.2.0-next.3" },
          devDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
          peerDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
          peerDependenciesMeta: { "@qntx/ui-emoji": { optional: true } },
        },
      ),
      "packages/ui-emoji/package.json": {
        name: "@qntx/ui-emoji",
        version: "0.2.0-next.2",
        publishConfig: {},
      },
    });
    expect(checkVersions(root).join("\n")).toContain(
      "publishable workspace packages must share one version",
    );
  });

  it("rejects missing, non-optional, ranged, drifted, optionalDependency, or aliased runtime @qntx/ui-emoji in packages/ui", () => {
    const missingPeer = fixture({
      ...workspace(
        {},
        { version: "0.2.0-next.3" },
        {
          version: "0.2.0-next.3",
          dependencies: { "@qntx/ui-tokens": "0.2.0-next.3" },
          devDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
        },
      ),
      "packages/ui-emoji/package.json": {
        name: "@qntx/ui-emoji",
        version: "0.2.0-next.3",
        publishConfig: {},
      },
    });
    expect(checkVersions(missingPeer).join("\n")).toContain(
      "peerDependencies.@qntx/ui-emoji must be declared at lockstep version 0.2.0-next.3",
    );

    const missingMeta = fixture({
      ...workspace(
        {},
        { version: "0.2.0-next.3" },
        {
          version: "0.2.0-next.3",
          dependencies: { "@qntx/ui-tokens": "0.2.0-next.3" },
          devDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
          peerDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
        },
      ),
      "packages/ui-emoji/package.json": {
        name: "@qntx/ui-emoji",
        version: "0.2.0-next.3",
        publishConfig: {},
      },
    });
    expect(checkVersions(missingMeta).join("\n")).toContain(
      "peerDependenciesMeta.@qntx/ui-emoji.optional must be true",
    );

    const nonOptionalMeta = fixture({
      ...workspace(
        {},
        { version: "0.2.0-next.3" },
        {
          version: "0.2.0-next.3",
          dependencies: { "@qntx/ui-tokens": "0.2.0-next.3" },
          devDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
          peerDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
          peerDependenciesMeta: { "@qntx/ui-emoji": { optional: false } },
        },
      ),
      "packages/ui-emoji/package.json": {
        name: "@qntx/ui-emoji",
        version: "0.2.0-next.3",
        publishConfig: {},
      },
    });
    expect(checkVersions(nonOptionalMeta).join("\n")).toContain(
      "peerDependenciesMeta.@qntx/ui-emoji.optional must be true",
    );

    const rangedPeer = fixture({
      ...workspace(
        {},
        { version: "0.2.0-next.3" },
        {
          version: "0.2.0-next.3",
          dependencies: { "@qntx/ui-tokens": "0.2.0-next.3" },
          devDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
          peerDependencies: { "@qntx/ui-emoji": "^0.2.0-next.3" },
          peerDependenciesMeta: { "@qntx/ui-emoji": { optional: true } },
        },
      ),
      "packages/ui-emoji/package.json": {
        name: "@qntx/ui-emoji",
        version: "0.2.0-next.3",
        publishConfig: {},
      },
    });
    expect(checkVersions(rangedPeer).join("\n")).toContain(
      "peerDependencies.@qntx/ui-emoji must be the lockstep version 0.2.0-next.3",
    );

    const workspacePeer = fixture({
      ...workspace(
        {},
        { version: "0.2.0-next.3" },
        {
          version: "0.2.0-next.3",
          dependencies: { "@qntx/ui-tokens": "0.2.0-next.3" },
          devDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
          peerDependencies: { "@qntx/ui-emoji": "workspace:*" },
          peerDependenciesMeta: { "@qntx/ui-emoji": { optional: true } },
        },
      ),
      "packages/ui-emoji/package.json": {
        name: "@qntx/ui-emoji",
        version: "0.2.0-next.3",
        publishConfig: {},
      },
    });
    expect(checkVersions(workspacePeer).join("\n")).toContain(
      "peerDependencies.@qntx/ui-emoji must not use the workspace protocol",
    );

    const driftedPeer = fixture({
      ...workspace(
        {},
        { version: "0.2.0-next.3" },
        {
          version: "0.2.0-next.3",
          dependencies: { "@qntx/ui-tokens": "0.2.0-next.3" },
          devDependencies: { "@qntx/ui-emoji": "0.2.0-next.2" },
          peerDependencies: { "@qntx/ui-emoji": "0.2.0-next.2" },
          peerDependenciesMeta: { "@qntx/ui-emoji": { optional: true } },
        },
      ),
      "packages/ui-emoji/package.json": {
        name: "@qntx/ui-emoji",
        version: "0.2.0-next.3",
        publishConfig: {},
      },
    });
    expect(checkVersions(driftedPeer).join("\n")).toContain(
      "peerDependencies.@qntx/ui-emoji must be the lockstep version 0.2.0-next.3",
    );

    const runtimeDep = fixture({
      ...workspace(
        {},
        { version: "0.2.0-next.3" },
        {
          version: "0.2.0-next.3",
          dependencies: {
            "@qntx/ui-tokens": "0.2.0-next.3",
            "@qntx/ui-emoji": "0.2.0-next.3",
          },
          devDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
          peerDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
          peerDependenciesMeta: { "@qntx/ui-emoji": { optional: true } },
        },
      ),
      "packages/ui-emoji/package.json": {
        name: "@qntx/ui-emoji",
        version: "0.2.0-next.3",
        publishConfig: {},
      },
    });
    expect(checkVersions(runtimeDep).join("\n")).toContain(
      "@qntx/ui-emoji must be an optional peerDependency, not a runtime dependency",
    );

    const optionalDep = fixture({
      ...workspace(
        {},
        { version: "0.2.0-next.3" },
        {
          version: "0.2.0-next.3",
          dependencies: { "@qntx/ui-tokens": "0.2.0-next.3" },
          optionalDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
          devDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
          peerDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
          peerDependenciesMeta: { "@qntx/ui-emoji": { optional: true } },
        },
      ),
      "packages/ui-emoji/package.json": {
        name: "@qntx/ui-emoji",
        version: "0.2.0-next.3",
        publishConfig: {},
      },
    });
    expect(checkVersions(optionalDep).join("\n")).toContain(
      "optionalDependencies.@qntx/ui-emoji: @qntx/ui-emoji must be an optional peerDependency, not a runtime dependency",
    );

    const aliasedDep = fixture({
      ...workspace(
        {},
        { version: "0.2.0-next.3" },
        {
          version: "0.2.0-next.3",
          dependencies: {
            "@qntx/ui-tokens": "0.2.0-next.3",
            "emoji-data": "npm:@qntx/ui-emoji@0.2.0-next.3",
          },
          devDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
          peerDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
          peerDependenciesMeta: { "@qntx/ui-emoji": { optional: true } },
        },
      ),
      "packages/ui-emoji/package.json": {
        name: "@qntx/ui-emoji",
        version: "0.2.0-next.3",
        publishConfig: {},
      },
    });
    expect(checkVersions(aliasedDep).join("\n")).toContain(
      "dependencies.emoji-data: @qntx/ui-emoji must be an optional peerDependency, not a runtime dependency",
    );

    const aliasedOptionalDep = fixture({
      ...workspace(
        {},
        { version: "0.2.0-next.3" },
        {
          version: "0.2.0-next.3",
          dependencies: { "@qntx/ui-tokens": "0.2.0-next.3" },
          optionalDependencies: {
            "emoji-data": "npm:@qntx/ui-emoji@0.2.0-next.3",
          },
          devDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
          peerDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
          peerDependenciesMeta: { "@qntx/ui-emoji": { optional: true } },
        },
      ),
      "packages/ui-emoji/package.json": {
        name: "@qntx/ui-emoji",
        version: "0.2.0-next.3",
        publishConfig: {},
      },
    });
    expect(checkVersions(aliasedOptionalDep).join("\n")).toContain(
      "optionalDependencies.emoji-data: @qntx/ui-emoji must be an optional peerDependency, not a runtime dependency",
    );

    const optionalDepRange = fixture({
      ...workspace(
        {},
        { version: "0.2.0-next.3" },
        {
          version: "0.2.0-next.3",
          dependencies: { "@qntx/ui-tokens": "0.2.0-next.3" },
          optionalDependencies: { "some-opt": "^1.0.0" },
          devDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
          peerDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
          peerDependenciesMeta: { "@qntx/ui-emoji": { optional: true } },
        },
      ),
      "packages/ui-emoji/package.json": {
        name: "@qntx/ui-emoji",
        version: "0.2.0-next.3",
        publishConfig: {},
      },
    });
    expect(checkVersions(optionalDepRange).join("\n")).toContain(
      "optionalDependencies.some-opt@^1.0.0 is not an exact version",
    );

    const emojiKeyOtherTarget = fixture({
      ...workspace(
        {},
        { version: "0.2.0-next.3" },
        {
          version: "0.2.0-next.3",
          dependencies: {
            "@qntx/ui-tokens": "0.2.0-next.3",
            "@qntx/ui-emoji": "npm:other-data@1.0.0",
          },
          devDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
          peerDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
          peerDependenciesMeta: { "@qntx/ui-emoji": { optional: true } },
        },
      ),
      "packages/ui-emoji/package.json": {
        name: "@qntx/ui-emoji",
        version: "0.2.0-next.3",
        publishConfig: {},
      },
    });
    const emojiKeyOtherErrors = checkVersions(emojiKeyOtherTarget).join("\n");
    expect(emojiKeyOtherErrors).toContain(
      "dependencies.@qntx/ui-emoji must be the lockstep version 0.2.0-next.3",
    );
    expect(emojiKeyOtherErrors).toContain(
      "dependencies.@qntx/ui-emoji: @qntx/ui-emoji must be an optional peerDependency, not a runtime dependency",
    );

    const emojiKeyOtherOptional = fixture({
      ...workspace(
        {},
        { version: "0.2.0-next.3" },
        {
          version: "0.2.0-next.3",
          dependencies: { "@qntx/ui-tokens": "0.2.0-next.3" },
          optionalDependencies: { "@qntx/ui-emoji": "npm:other-data@1.0.0" },
          devDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
          peerDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
          peerDependenciesMeta: { "@qntx/ui-emoji": { optional: true } },
        },
      ),
      "packages/ui-emoji/package.json": {
        name: "@qntx/ui-emoji",
        version: "0.2.0-next.3",
        publishConfig: {},
      },
    });
    const emojiKeyOptErrors = checkVersions(emojiKeyOtherOptional).join("\n");
    expect(emojiKeyOptErrors).toContain(
      "optionalDependencies.@qntx/ui-emoji must be the lockstep version 0.2.0-next.3",
    );
    expect(emojiKeyOptErrors).toContain(
      "optionalDependencies.@qntx/ui-emoji: @qntx/ui-emoji must be an optional peerDependency, not a runtime dependency",
    );

    const tokensAliasedAway = fixture({
      ...workspace(
        {},
        { version: "0.2.0-next.3" },
        {
          version: "0.2.0-next.3",
          dependencies: { "@qntx/ui-tokens": "npm:other-tokens@1.0.0" },
          devDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
          peerDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
          peerDependenciesMeta: { "@qntx/ui-emoji": { optional: true } },
        },
      ),
      "packages/ui-emoji/package.json": {
        name: "@qntx/ui-emoji",
        version: "0.2.0-next.3",
        publishConfig: {},
      },
    });
    expect(checkVersions(tokensAliasedAway).join("\n")).toContain(
      "dependencies.@qntx/ui-tokens must be the lockstep version 0.2.0-next.3",
    );

    const tokensPackedTarball = fixture({
      ...workspace(
        {},
        { version: "0.2.0-next.3" },
        {
          version: "0.2.0-next.3",
          dependencies: { "@qntx/ui-tokens": "file:../packs/qntx-ui-tokens-0.2.0-next.3.tgz" },
          devDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
          peerDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
          peerDependenciesMeta: { "@qntx/ui-emoji": { optional: true } },
        },
      ),
      "packages/ui-emoji/package.json": {
        name: "@qntx/ui-emoji",
        version: "0.2.0-next.3",
        publishConfig: {},
      },
    });
    expect(checkVersions(tokensPackedTarball).join("\n")).toContain(
      "dependencies.@qntx/ui-tokens@file:../packs/qntx-ui-tokens-0.2.0-next.3.tgz is not an exact version",
    );

    const nonFixtureTarball = fixture({
      ...workspace(
        {},
        { version: "0.2.0-next.3" },
        {
          version: "0.2.0-next.3",
          dependencies: {
            "@qntx/ui-tokens": "0.2.0-next.3",
            "some-pkg": "file:../packs/some-pkg-1.0.0.tgz",
          },
          devDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
          peerDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
          peerDependenciesMeta: { "@qntx/ui-emoji": { optional: true } },
        },
      ),
      "packages/ui-emoji/package.json": {
        name: "@qntx/ui-emoji",
        version: "0.2.0-next.3",
        publishConfig: {},
      },
    });
    expect(checkVersions(nonFixtureTarball).join("\n")).toContain(
      "dependencies.some-pkg@file:../packs/some-pkg-1.0.0.tgz is not an exact version",
    );

    const internalAliasOtherKey = fixture({
      ...workspace(
        {},
        { version: "0.2.0-next.3" },
        {
          version: "0.2.0-next.3",
          dependencies: {
            "@qntx/ui-tokens": "0.2.0-next.3",
            tok: "npm:@qntx/ui-tokens@0.2.0-next.3",
          },
          devDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
          peerDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
          peerDependenciesMeta: { "@qntx/ui-emoji": { optional: true } },
        },
      ),
      "packages/ui-emoji/package.json": {
        name: "@qntx/ui-emoji",
        version: "0.2.0-next.3",
        publishConfig: {},
      },
    });
    expect(checkVersions(internalAliasOtherKey).join("\n")).toContain(
      "dependencies.tok must not alias internal package @qntx/ui-tokens",
    );
  });

  it("rejects @qntx/ui-emoji version drift in bun.lock", () => {
    const root = fixture({
      ...workspace(
        {},
        { version: "0.2.0-next.3" },
        {
          version: "0.2.0-next.3",
          dependencies: { "@qntx/ui-tokens": "0.2.0-next.3" },
          devDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
          peerDependencies: { "@qntx/ui-emoji": "0.2.0-next.3" },
          peerDependenciesMeta: { "@qntx/ui-emoji": { optional: true } },
        },
      ),
      "packages/ui-emoji/package.json": {
        name: "@qntx/ui-emoji",
        version: "0.2.0-next.3",
        publishConfig: {},
      },
      "bun.lock": {
        workspaces: {
          "packages/ui-tokens": { version: "0.2.0-next.3" },
          "packages/ui-emoji": { version: "0.2.0-next.2" },
          "packages/ui": { version: "0.2.0-next.3" },
        },
      },
    });
    expect(checkVersions(root).join("\n")).toContain(
      "bun.lock: workspaces.packages/ui-emoji has version 0.2.0-next.2, expected 0.2.0-next.3",
    );
  });

  it("passes the real tree through the Bun entrypoint", () => {
    const result = spawnSync("bun", ["tools/check-versions.ts"], {
      cwd: join(import.meta.dirname, ".."),
      encoding: "utf8",
    });
    expect(result.status, `${result.stdout}${result.stderr}`).toBe(0);
  });
});
