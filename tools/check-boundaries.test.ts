import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vite-plus/test";

import { checkBoundaries } from "./check-boundaries.ts";

const roots: string[] = [];
const barrel = "packages/ui/src/index.ts";
const rfc = "docs/rfc/0005-rebuild.md";
const source = (path: string) => readFileSync(join(import.meta.dirname, "..", path), "utf8");
const pager = "packages/ui/src/gestures/pager-gesture-context.ts";
const readPager = 'import { PagerGestureContext } from "../gestures/pager-gesture-context";';
const readPagerJs = 'import { PagerGestureContext } from "../gestures/pager-gesture-context.js";';

function git(root: string, ...args: string[]) {
  execFileSync("git", args, { cwd: root, stdio: "pipe", timeout: 10_000 });
}

function commit(root: string) {
  git(root, "add", ".");
  git(
    root,
    "-c",
    "user.name=Fixture",
    "-c",
    "user.email=fixture@example.invalid",
    "commit",
    "-qm",
    "test: baseline",
  );
}

function fixture(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "boundary-fixture-"));
  roots.push(root);
  for (const [path, text] of Object.entries({
    [rfc]: source(rfc),
    [barrel]: source(barrel),
    ...files,
  })) {
    mkdirSync(join(root, path, ".."), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  git(root, "init", "-q");
  commit(root);
  git(root, "update-ref", "refs/remotes/origin/main", "HEAD");
  return root;
}

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe("checkBoundaries", () => {
  it("distinguishes retained controls from outgoing shell modules", () => {
    const control = "packages/ui/src/primitives/probe.ts";
    const root = fixture({
      "packages/ui/package.json": JSON.stringify({ dependencies: { react: "*" } }),
      [pager]: source(pager),
      "packages/ui/src/primitives/slider.native.tsx": `import type {} from "./slider.types";\n${readPager}`,
      "packages/ui/src/primitives/slider.web.tsx": 'import type {} from "./slider.types";',
      "packages/ui/src/gestures/shell-gesture-context.ts": "export {};",
      "packages/ui/src/gestures/helper.ts": "export {};",
      "packages/ui/src/primitives/blur-target-context.ts":
        "export const useBlurTarget = () => null;",
    });
    writeFileSync(join(root, "packages/ui/src/gestures/shell-gesture-context.ts"), readPager);
    writeFileSync(
      join(root, control),
      'import "../gestures/helper";\nimport { useBlurTarget } from "./blur-target-context";',
    );
    expect(checkBoundaries(root)).toStrictEqual([]);
    writeFileSync(join(root, control), readPager);
    expect(checkBoundaries(root)).toStrictEqual(
      ["web", "ios", "android"].map((host) => ({
        file: control,
        line: 1,
        rule: "shell-dependency",
        message: `${host}: new dependency on ${pager}`,
      })),
    );
  });

  it("rejects new and reintroduced shell edges by identity", () => {
    const original = "packages/ui/src/primitives/original.ts";
    const renamed = "packages/ui/src/primitives/renamed.ts";
    const other = 'import "../gestures/shell-gesture-context";';
    const root = fixture({
      "packages/ui/package.json": "{}",
      [pager]: "export const PagerGestureContext = {};",
      "packages/ui/src/gestures/shell-gesture-context.ts": "export {};",
      [original]: readPagerJs + other,
    });
    const write = (file: string, text: string) => writeFileSync(join(root, file), text);
    const crossings = () =>
      checkBoundaries(root)
        .map(({ file, message }) => `${file} ${message}`)
        .toSorted();
    const hosts = ["web", "ios", "android"];
    const targets = [pager, "packages/ui/src/gestures/shell-gesture-context.ts"];
    const added = hosts
      .flatMap((host) => targets.map((target) => `${renamed} ${host}: new dependency on ${target}`))
      .toSorted();
    const repeated = 'import "../gestures/./pager-gesture-context.ts";';
    for (const declarations of [
      [readPager, other, repeated],
      [other, repeated, readPager],
    ]) {
      for (const keep of [false, true]) {
        write(original, keep ? declarations.join("\n") : "");
        write(renamed, "");
        expect(crossings()).toStrictEqual([]);
        write(renamed, declarations.join("\n"));
        expect(crossings()).toStrictEqual(added);
      }
    }
    write(renamed, "");
    write(original, "");
    commit(root);
    write(original, readPager);
    expect(crossings()).toStrictEqual([]);
    git(root, "update-ref", "refs/remotes/origin/main", "HEAD");
    expect(crossings()).toStrictEqual(
      hosts.map((host) => `${original} ${host}: new dependency on ${pager}`).toSorted(),
    );
  });

  const probe = "packages/ui/src/primitives/probe.ts";
  const pagerSource =
    'import type {} from "./pager-gesture-context.types";\nexport const PagerGestureContext = {};';
  const webPager = pager.replace(".ts", ".web.ts");
  const tsxPager = `${pager}x`;
  const reexport = (suffix: string) =>
    `export { PagerGestureContext } from "../gestures/pager-gesture-context${suffix}";`;
  const edge = (host: string, target: string) => ({
    file: probe,
    line: 1,
    rule: "shell-dependency",
    message: `${host}: new dependency on ${target}`,
  });
  const ts = { web: pager, native: pager };
  const tsx = { web: tsxPager, native: tsxPager };
  const unmatchedWeb = {
    file: webPager,
    line: 1,
    rule: "platform-pair",
    message: "pager-gesture-context.web.ts has no required platform counterpart",
  };

  it.each([
    {
      files: [pager, webPager],
      targets: { "": { web: webPager, native: pager }, ".js": ts, ".jsx": ts, ".ts": ts },
    },
    { files: [pager], targets: { "": ts, ".js": ts, ".jsx": ts, ".ts": ts } },
    { files: [tsxPager], targets: { "": tsx, ".js": tsx, ".jsx": tsx, ".tsx": tsx } },
    {
      files: [pager, tsxPager],
      targets: { "": { web: tsxPager, native: pager }, ".js": ts, ".jsx": ts, ".tsx": tsx },
    },
  ])(
    "compares resolved targets even when the importer is unchanged (row %#)",
    ({ files, targets }) => {
      const requests = Object.entries(targets);
      for (const [before, from] of requests) {
        const root = fixture({
          "packages/ui/package.json": "{}",
          ...Object.fromEntries(files.map((file) => [file, pagerSource])),
          [probe]: reexport(before),
        });
        for (const [after, to] of requests) {
          writeFileSync(join(root, probe), reexport(after));
          const results = checkBoundaries(root);
          const context = `${before || "extensionless"} -> ${after || "extensionless"}`;
          const edges = results.filter((v) => v.rule === "shell-dependency");
          expect
            .soft(
              edges.filter((v) => v.message.startsWith("web:")),
              context,
            )
            .toStrictEqual(from.web === to.web ? [] : [edge("web", to.web)]);
          expect(edges.filter((v) => !v.message.startsWith("web:"))).toStrictEqual(
            from.native === to.native ? [] : [edge("ios", to.native), edge("android", to.native)],
          );
          expect(results.filter((v) => v.rule !== "shell-dependency")).toStrictEqual(
            files.includes(webPager) ? [unmatchedWeb] : [],
          );
        }
      }
    },
  );

  it("only adds an extensionless Web edge when the shared source is absent", () => {
    const root = fixture({
      "packages/ui/package.json": "{}",
      [webPager]: pagerSource,
      [probe]: "",
    });
    for (const suffix of ["", ".js", ".jsx", ".ts"]) {
      writeFileSync(join(root, probe), reexport(suffix));
      const results = checkBoundaries(root);
      expect
        .soft(
          results.filter((v) => v.rule === "shell-dependency"),
          suffix,
        )
        .toStrictEqual(suffix === "" ? [edge("web", webPager)] : []);
      expect(results.filter((v) => v.rule !== "shell-dependency")).toStrictEqual([unmatchedWeb]);
    }
  });

  it("compares resolved targets even when the importer is unchanged", () => {
    const root = fixture({
      "packages/ui/package.json": "{}",
      [pager]: "export const PagerGestureContext = {};",
      [probe]: readPager,
    });
    writeFileSync(join(root, probe), readPagerJs);
    expect(checkBoundaries(root)).toStrictEqual([]);
    for (const platform of ["web", "ios", "android"]) {
      writeFileSync(join(root, pager.replace(".ts", `.${platform}.ts`)), pagerSource);
    }
    for (const declaration of [readPager, readPagerJs]) {
      writeFileSync(join(root, probe), declaration);
      const hosts = declaration === readPager ? ["web", "ios", "android"] : ["ios", "android"];
      expect(checkBoundaries(root).map(({ message }) => message)).toStrictEqual(
        hosts.map(
          (host) =>
            `${host}: new dependency on packages/ui/src/gestures/pager-gesture-context.${host}.ts`,
        ),
      );
    }
  });

  it("fails visibly on unreadable history and malformed current or base sources", () => {
    const control = "packages/ui/src/primitives/probe.ts";
    const root = fixture({
      "packages/ui/package.json": "{}",
      [pager]: "export const PagerGestureContext = {};",
      [control]: "import {",
    });
    expect(() => checkBoundaries(root)).toThrow(/probe\.ts/);
    writeFileSync(join(root, control), readPager);
    expect(() => checkBoundaries(root)).toThrow(/merge base with origin\/main/);
    git(root, "update-ref", "-d", "refs/remotes/origin/main");
    expect(() => checkBoundaries(root)).toThrow(/Fetch origin\/main/);
  });

  it("reports the crossing at a local facade", () => {
    const facade = "packages/ui/src/components/facade.native.ts";
    const lazy = "packages/ui/src/components/lazy.native.ts";
    const root = fixture({
      "packages/ui/package.json": JSON.stringify({ dependencies: { "react-native": "*" } }),
      [pager]: "export const PagerGestureContext = {};",
      "packages/ui/src/components/icon-button.ts": "export const IconButton = {};",
      "packages/ui/src/gestures/helper.ts": "export const helper = {};",
      "packages/ui/src/gestures/shell-gesture-context.ts": "export {};",
      "packages/ui/src/components/facade.web.ts": 'import type {} from "./facade.types";',
      "packages/ui/src/components/lazy.web.ts": 'import type {} from "./lazy.types";',
    });
    const write = (file: string, text: string) => writeFileSync(join(root, file), text);
    write(
      "packages/ui/src/components/consumer.ts",
      [
        'import { IconButton } from "./icon-button";',
        'import { helper } from "../gestures/helper";',
        'import type { PagerGestureContext } from "../gestures/pager-gesture-context";',
        'export type { PagerGestureContext } from "../gestures/pager-gesture-context";',
        'export * from "./facade";',
        'export * from "./lazy";',
      ].join("\n"),
    );
    write("packages/ui/src/gestures/shell-gesture-context.ts", readPager);
    const expected = [
      { file: facade, line: 2 },
      { file: lazy, line: 3 },
    ].flatMap((location) =>
      ["ios", "android"].map((host) => ({
        ...location,
        rule: "shell-dependency",
        message: `${host}: new dependency on ${pager}`,
      })),
    );
    for (const extension of ["", ".js", ".jsx"]) {
      const spec = `../gestures/pager-gesture-context${extension}`;
      write(
        facade,
        `import type {} from "./facade.types";\nexport { PagerGestureContext } from "${spec}";`,
      );
      write(
        lazy,
        `import type {} from "./lazy.types";\nimport "react-native";\nexport const load = () => import("${spec}");`,
      );
      expect(checkBoundaries(root)).toStrictEqual(expected);
    }
  });

  it("flags a component that merges through the imported core cn", () => {
    const root = fixture({
      "packages/ui/package.json": JSON.stringify({ dependencies: {}, peerDependencies: {} }),
      "packages/ui/src/widget.tsx":
        'import { cn } from "./cn";\nexport function Widget(): string { return cn("a", "b"); }\n',
    });
    expect(checkBoundaries(root).map((violation) => violation.rule)).toContain(
      "consumer-class-merge",
    );
  });

  it("flags forbidden meowl imports", () => {
    const root = fixture({
      "packages/ui/package.json": JSON.stringify({ dependencies: {}, peerDependencies: {} }),
      "packages/ui/src/widget.ts": 'import x from "@meowl/ui";\nexport const y = x;\n',
    });
    expect(checkBoundaries(root).map((violation) => violation.rule)).toContain("forbidden-import");
  });

  it("flags a native-only re-export in shared source", () => {
    const root = fixture({
      "packages/ui/package.json": JSON.stringify({ dependencies: {}, peerDependencies: {} }),
      "packages/ui/src/probe.ts": 'export { View } from "react-native";\n',
    });
    expect(checkBoundaries(root).map((violation) => violation.rule)).toContain(
      "platform-isolation",
    );
  });

  it("flags a native-only dynamic import in shared source", () => {
    const root = fixture({
      "packages/ui/package.json": JSON.stringify({ dependencies: {}, peerDependencies: {} }),
      "packages/ui/src/probe.ts":
        'export function load(): unknown { return import("react-native"); }\n',
    });
    expect(checkBoundaries(root).map((violation) => violation.rule)).toContain(
      "platform-isolation",
    );
  });

  it("flags a runtime dependency in ui-emoji", () => {
    const root = fixture({
      "packages/ui/package.json": JSON.stringify({ dependencies: {}, peerDependencies: {} }),
      "packages/ui-emoji/package.json": JSON.stringify({ dependencies: { "left-pad": "1.0.0" } }),
      "packages/ui-emoji/src/index.ts": "export {};\n",
    });
    expect(checkBoundaries(root).map((violation) => violation.rule)).toContain(
      "emoji-runtime-deps",
    );
  });

  it("flags an optional runtime dependency in ui-emoji", () => {
    const root = fixture({
      "packages/ui/package.json": JSON.stringify({ dependencies: {}, peerDependencies: {} }),
      "packages/ui-emoji/package.json": JSON.stringify({
        optionalDependencies: { "left-pad": "1.0.0" },
      }),
      "packages/ui-emoji/src/index.ts": "export {};\n",
    });
    expect(checkBoundaries(root).map((violation) => violation.rule)).toContain(
      "emoji-runtime-deps",
    );
  });

  it("flags a React import in ui-emoji", () => {
    const root = fixture({
      "packages/ui/package.json": JSON.stringify({ dependencies: {}, peerDependencies: {} }),
      "packages/ui-emoji/package.json": JSON.stringify({ dependencies: {} }),
      "packages/ui-emoji/src/thing.ts":
        'import { useMemo } from "react";\nexport const x = useMemo;\n',
    });
    expect(checkBoundaries(root).map((violation) => violation.rule)).toContain("emoji-react");
  });

  it("flags product-code imports in ui-emoji", () => {
    const root = fixture({
      "packages/ui/package.json": JSON.stringify({ dependencies: {}, peerDependencies: {} }),
      "packages/ui-emoji/package.json": JSON.stringify({ dependencies: {} }),
      "packages/ui-emoji/src/thing.ts":
        'import { Button } from "@qntx/ui";\nexport const x = Button;\n',
    });
    expect(checkBoundaries(root).map((violation) => violation.rule)).toContain(
      "emoji-product-code",
    );
  });

  it("flags the ui barrel pulling in ui-emoji", () => {
    const root = fixture({
      "packages/ui/package.json": JSON.stringify({ dependencies: {}, peerDependencies: {} }),
      [barrel]: `${source(barrel)}export * from "@qntx/ui-emoji";\n`,
      "packages/ui-emoji/package.json": JSON.stringify({ dependencies: {} }),
      "packages/ui-emoji/src/index.ts": "export {};\n",
    });
    expect(checkBoundaries(root).map((violation) => violation.rule)).toContain("emoji-ui-barrel");
  });
});
