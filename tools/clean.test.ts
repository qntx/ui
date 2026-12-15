import { existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vite-plus/test";

import { cleanDist } from "./clean.ts";

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

function fixture(): string {
  const root = mkdtempSync(join(tmpdir(), "clean-fixture-"));
  roots.push(root);
  for (const dir of [
    "packages/ui/dist",
    "packages/ui-tokens/dist",
    "apps/gallery/dist",
    "apps/other/dist",
    "dist",
  ]) {
    mkdirSync(join(root, dir), { recursive: true });
  }
  return root;
}

describe("cleanDist", () => {
  it("removes only package dist output and the gallery dist output", () => {
    const root = fixture();
    expect(cleanDist(root).toSorted()).toStrictEqual([
      join("apps", "gallery", "dist"),
      join("packages", "ui-tokens", "dist"),
      join("packages", "ui", "dist"),
    ]);
    expect(existsSync(join(root, "packages/ui/dist"))).toBe(false);
    expect(existsSync(join(root, "packages/ui-tokens/dist"))).toBe(false);
    expect(existsSync(join(root, "apps/gallery/dist"))).toBe(false);
    expect(existsSync(join(root, "apps/other/dist"))).toBe(true);
    expect(existsSync(join(root, "dist"))).toBe(true);
  });

  it("passes when no dist output exists", () => {
    const root = mkdtempSync(join(tmpdir(), "clean-fixture-"));
    roots.push(root);
    expect(cleanDist(root)).toStrictEqual([]);
  });
});
