import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { describe, expect, it } from "vite-plus/test";

import { nativeCssErrors, packList } from "./check-pack.ts";

describe("pack inventory", () => {
  it("packs ui-tokens without source or test files", () => {
    const root = resolve(import.meta.dirname, "..");
    const { files, error } = packList(root, "packages/ui-tokens");
    expect(error).toBeUndefined();
    expect(files).toContain("package.json");
    expect(files.some((file) => file.startsWith("src/") || file.includes(".test."))).toBe(false);
  });

  it("rejects a missing or importing native stylesheet", () => {
    const root = mkdtempSync(join(tmpdir(), "qntx-check-pack-"));
    try {
      expect(nativeCssErrors(root)).toStrictEqual(["packages/ui: missing dist/native.css"]);
      const dist = join(root, "packages", "ui", "dist");
      mkdirSync(dist, { recursive: true });
      writeFileSync(join(dist, "native.css"), '@import "@qntx/ui-tokens/uniwind.css";\n');
      expect(nativeCssErrors(root)).toStrictEqual([
        "packages/ui: dist/native.css must be self-contained but contains @import",
      ]);
      writeFileSync(join(dist, "native.css"), '@source "./native";\n');
      expect(nativeCssErrors(root)).toStrictEqual([]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
