import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vite-plus/test";

import { checkWorklets } from "./check-worklets.ts";

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

function fixture(source: string, dist: string): string {
  const root = mkdtempSync(join(tmpdir(), "worklets-fixture-"));
  roots.push(root);
  mkdirSync(join(root, "packages/ui/src/primitives"), { recursive: true });
  mkdirSync(join(root, "packages/ui/dist/native/primitives"), { recursive: true });
  writeFileSync(join(root, "packages/ui/src/primitives/x.native.ts"), source);
  writeFileSync(join(root, "packages/ui/dist/native/primitives/x.native.js"), dist);
  return root;
}

const workletSource =
  'export function run(): () => void {\n  return () => {\n    "worklet";\n    globalThis.value = 1;\n  };\n}\n';

describe("checkWorklets", () => {
  it("passes when source and dist worklet counts match", () => {
    const root = fixture(
      workletSource,
      'export function run() {\n  return () => {\n    "worklet";\n    globalThis.value = 1;\n  };\n}\n',
    );
    expect(checkWorklets(root).errors).toStrictEqual([]);
  });

  it("fails when packing drops a worklet", () => {
    const root = fixture(workletSource, "export function run() { return () => undefined; }\n");
    expect(checkWorklets(root).errors.join("\n")).toContain("source worklets");
  });
});
