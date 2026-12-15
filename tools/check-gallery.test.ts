import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vite-plus/test";

import { checkGallery, exportedComponents } from "./check-gallery.ts";

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe("checkGallery", () => {
  it("finds PascalCase component exports", () => {
    const root = mkdtempSync(join(tmpdir(), "gallery-components-"));
    roots.push(root);
    const index = join(root, "index.ts");
    writeFileSync(index, "export function Button(): null { return null; }\nexport const x = 1;\n");
    expect(exportedComponents(index).has("Button")).toBe(true);
    expect(exportedComponents(index).has("x")).toBe(false);
  });

  it("requires a specimen or exemption for an exported component", () => {
    const root = mkdtempSync(join(tmpdir(), "gallery-fixture-"));
    roots.push(root);
    mkdirSync(join(root, "packages/ui/src"), { recursive: true });
    writeFileSync(
      join(root, "packages/ui/src/index.ts"),
      "export function Button(): null { return null; }\n",
    );
    expect(checkGallery(root).join("\n")).toContain("Button");
  });
});
