import { resolve } from "node:path";

import { describe, expect, it } from "vite-plus/test";

import { packList } from "./check-pack.ts";

describe("pack inventory", () => {
  it("packs ui-tokens without source or test files", () => {
    const root = resolve(import.meta.dirname, "..");
    const { files, error } = packList(root, "packages/ui-tokens");
    expect(error).toBeUndefined();
    expect(files).toContain("package.json");
    expect(files.some((file) => file.startsWith("src/") || file.includes(".test."))).toBe(false);
  });
});
