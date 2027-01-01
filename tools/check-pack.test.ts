import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { describe, expect, it } from "vite-plus/test";

import { frameworkCssImportErrors, nativeCssErrors, packList } from "./check-pack.ts";

describe("pack inventory", () => {
  it("packs ui-tokens without source or test files", () => {
    const root = resolve(import.meta.dirname, "..");
    const { files, error } = packList(root, "packages/ui-tokens");
    expect(error).toBeUndefined();
    expect(files).toContain("package.json");
    expect(files.some((file) => file.startsWith("src/") || file.includes(".test."))).toBe(false);
  });

  it("packs ui-emoji without source, data, vendor, or test files", () => {
    const root = resolve(import.meta.dirname, "..");
    const { files, error } = packList(root, "packages/ui-emoji");
    expect(error).toBeUndefined();
    expect(files).toContain("package.json");
    expect(files).toContain("dist/manifest.json");
    expect(files.some((file) => /^dist\/assets\/160\/[0-9a-f]{64}\.webp$/u.test(file))).toBe(true);
    expect(
      files.some(
        (file) =>
          file.startsWith("src/") ||
          file.startsWith("data/") ||
          file.startsWith("vendor/") ||
          file.includes(".test."),
      ),
    ).toBe(false);
  });

  it("rejects framework imports in shipped stylesheets", () => {
    const root = mkdtempSync(join(tmpdir(), "qntx-check-pack-"));
    try {
      const tokensDist = join(root, "packages", "ui-tokens", "dist");
      const uiDist = join(root, "packages", "ui", "dist");
      mkdirSync(tokensDist, { recursive: true });
      mkdirSync(uiDist, { recursive: true });
      writeFileSync(join(tokensDist, "theme.css"), "@import 'uniwind';\n");
      writeFileSync(join(uiDist, "web.css"), '@import   "tailwindcss";\n');
      expect(frameworkCssImportErrors(root)).toStrictEqual([
        "packages/ui-tokens: dist/theme.css must not import framework stylesheet uniwind",
        "packages/ui: dist/web.css must not import framework stylesheet tailwindcss",
      ]);
      writeFileSync(join(tokensDist, "theme.css"), "@theme {\n}\n");
      writeFileSync(join(uiDist, "web.css"), '@import "@qntx/ui-tokens/tailwind.css";\n');
      expect(frameworkCssImportErrors(root)).toStrictEqual([]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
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
