import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vite-plus/test";

import { checkWorkflows } from "./check-workflows.ts";

const roots: string[] = [];

const writeWorkflow = (text: string): string => {
  const root = mkdtempSync(join(tmpdir(), "qntx-workflows-"));
  roots.push(root);
  mkdirSync(join(root, ".github", "workflows"), { recursive: true });
  writeFileSync(join(root, ".github", "workflows", "ci.yml"), text);
  return root;
};

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe("checkWorkflows", () => {
  it("accepts a commit-pinned external workflow", () => {
    const root = writeWorkflow(
      "jobs:\n  ci:\n    uses: qntx/workflows/.github/workflows/ci-bun.yml@07b484b7a5d2463b31e151b3ddb18c2adc9c4260\n",
    );
    expect(checkWorkflows(root)).toStrictEqual([]);
  });

  it("rejects a tag-pinned external workflow", () => {
    const root = writeWorkflow(
      "jobs:\n  ci:\n    uses: qntx/workflows/.github/workflows/ci-bun.yml@v2\n",
    );
    expect(checkWorkflows(root)).toStrictEqual([
      "ci.yml: unpinned external workflow or action qntx/workflows/.github/workflows/ci-bun.yml@v2",
    ]);
  });

  it("rejects a branch-pinned external action", () => {
    const root = writeWorkflow("steps:\n  - uses: actions/checkout@main\n");
    expect(checkWorkflows(root)).toHaveLength(1);
  });
});
