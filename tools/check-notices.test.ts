import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vite-plus/test";

import { checkNotices } from "./check-notices.ts";

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe("checkNotices", () => {
  it("fails a vendored icons directory without the required notice", () => {
    const root = mkdtempSync(join(tmpdir(), "notices-fixture-"));
    roots.push(root);
    mkdirSync(join(root, "packages/ui/icons"), { recursive: true });
    writeFileSync(join(root, "THIRD_PARTY_NOTICES.md"), "# notices\n");
    expect(checkNotices(root).join("\n")).toContain("Solar Icons");
  });

  it("passes an empty repository with a notice file", () => {
    const root = mkdtempSync(join(tmpdir(), "notices-fixture-"));
    roots.push(root);
    writeFileSync(join(root, "THIRD_PARTY_NOTICES.md"), "# notices\n");
    expect(checkNotices(root)).toStrictEqual([]);
  });
});
