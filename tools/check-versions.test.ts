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

function fixture(manifest: object): string {
  const root = mkdtempSync(join(tmpdir(), "versions-fixture-"));
  roots.push(root);
  for (const dir of ["", "packages/ui", "packages/ui-tokens"]) {
    mkdirSync(join(root, dir), { recursive: true });
    writeFileSync(join(root, dir, "package.json"), JSON.stringify(manifest));
  }
  return root;
}

describe("checkVersions", () => {
  it("accepts exact pins with matching peer floors", () => {
    const root = fixture({
      version: "0.0.0",
      dependencies: { exact: "1.2.3" },
      peerDependencies: { exact: "^1.2.3" },
      devDependencies: { exact: "1.2.3" },
    });
    expect(checkVersions(root)).toStrictEqual([]);
  });

  it("rejects range dependencies and mismatched peer floors", () => {
    const root = fixture({
      version: "0.0.0",
      dependencies: { exact: "^1.2.3" },
      peerDependencies: { exact: "^1.2.4" },
      devDependencies: { exact: "1.2.3" },
    });
    expect(checkVersions(root).join("\n")).toContain("not an exact version");
    expect(checkVersions(root).join("\n")).toContain("floor 1.2.4");
  });
});
