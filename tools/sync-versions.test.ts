import { describe, expect, it } from "vite-plus/test";

import { syncConsumerDeps, syncInternalDeps } from "./sync-versions.ts";

describe("syncInternalDeps", () => {
  it("rewrites internal dependency specs to the lockstep version", () => {
    const pkg = {
      dependencies: { "@qntx/ui-tokens": "workspace:*", react: "19.3.0" },
      devDependencies: { "@qntx/ui": "0.0.0" },
      peerDependencies: { "@qntx/ui-tokens": "workspace:*" },
    };
    expect(syncInternalDeps(pkg, "0.1.0", new Set(["@qntx/ui", "@qntx/ui-tokens"]))).toBe(true);
    expect(pkg).toStrictEqual({
      dependencies: { "@qntx/ui-tokens": "0.1.0", react: "19.3.0" },
      devDependencies: { "@qntx/ui": "0.1.0" },
      peerDependencies: { "@qntx/ui-tokens": "0.1.0" },
    });
  });

  it("leaves already synchronized and external dependencies unchanged", () => {
    const pkg = {
      dependencies: { "@qntx/ui-tokens": "0.1.0", react: "19.3.0" },
    };
    expect(syncInternalDeps(pkg, "0.1.0", new Set(["@qntx/ui-tokens"]))).toBe(false);
    expect(pkg.dependencies).toStrictEqual({ "@qntx/ui-tokens": "0.1.0", react: "19.3.0" });
  });
});

describe("syncConsumerDeps", () => {
  it("rewrites internal packed-tarball fixture paths to the lockstep version", () => {
    const pkg = {
      dependencies: {
        "@qntx/ui": "file:../packs/qntx-ui-0.0.0.tgz",
        "@qntx/ui-tokens": "file:../packs/qntx-ui-tokens-0.0.0.tgz",
        react: "19.3.0",
      },
    };
    expect(syncConsumerDeps(pkg, "0.1.0", new Set(["@qntx/ui", "@qntx/ui-tokens"]))).toBe(true);
    expect(pkg.dependencies).toStrictEqual({
      "@qntx/ui": "file:../packs/qntx-ui-0.1.0.tgz",
      "@qntx/ui-tokens": "file:../packs/qntx-ui-tokens-0.1.0.tgz",
      react: "19.3.0",
    });
  });
});
