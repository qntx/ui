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
      'jobs:\n  ci:\n    uses: qntx/workflows/.github/workflows/ci-bun.yml@b80a6b985e77af629acf98f880d601bf79ed10fe # v2.16.0\n    with:\n      scripts: "check"\n',
    );
    expect(checkWorkflows(root)).toStrictEqual([]);
  });

  it("rejects a ci-bun caller with a script list instead of the gate", () => {
    const root = writeWorkflow(
      'jobs:\n  ci:\n    uses: qntx/workflows/.github/workflows/ci-bun.yml@b80a6b985e77af629acf98f880d601bf79ed10fe\n    with:\n      scripts: "check:commits check:secrets check:pkg test:visual test:consumer"\n',
    );
    expect(checkWorkflows(root)).toStrictEqual([
      'ci.yml: ci-bun caller must pass exactly scripts: "check"',
    ]);
  });

  it("rejects a ci-bun caller with no scripts input", () => {
    const root = writeWorkflow(
      "jobs:\n  ci:\n    uses: qntx/workflows/.github/workflows/ci-bun.yml@b80a6b985e77af629acf98f880d601bf79ed10fe\n",
    );
    expect(checkWorkflows(root).join("\n")).toContain('scripts: "check"');
  });

  it("rejects a tag-pinned external workflow", () => {
    const root = writeWorkflow(
      'jobs:\n  ci:\n    uses: qntx/workflows/.github/workflows/ci-bun.yml@v2\n    with:\n      scripts: "check"\n',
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
