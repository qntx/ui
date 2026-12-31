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

  it("accepts expected visual baselines and rejects names no case produces", () => {
    const root = mkdtempSync(join(tmpdir(), "gallery-baselines-"));
    roots.push(root);
    mkdirSync(join(root, "packages/ui/src/components"), { recursive: true });
    writeFileSync(
      join(root, "packages/ui/src/index.ts"),
      "export function Button(): null { return null; }\n",
    );
    writeFileSync(
      join(root, "packages/ui/src/components/button.specimen.tsx"),
      `import { defineSpecimens } from "../../gallery/define-specimens";
export const specimens = defineSpecimens({
  group: "actions",
  component: "Button",
  platforms: ["web"],
  states: { Default: () => null },
});
`,
    );
    const screenshots = join(root, "tests/visual/__screenshots__/gallery.spec.ts");
    mkdirSync(screenshots, { recursive: true });
    writeFileSync(join(screenshots, "gallery-actions-Button-Default-375-light.png"), "");
    writeFileSync(
      join(screenshots, "gallery-actions-Button-Default-375-light-ltr-default-hover-0.png"),
      "",
    );

    const errors = checkGallery(root);
    expect(errors.join("\n")).not.toContain("gallery-actions-Button-Default-375-light.png");
    expect(errors.join("\n")).toContain(
      "no visual case produces gallery-actions-Button-Default-375-light-ltr-default-hover-0.png",
    );
  });

  it("accepts specimens for emoji subpath exports and rejects unknown components", () => {
    const root = mkdtempSync(join(tmpdir(), "gallery-subpath-"));
    roots.push(root);
    mkdirSync(join(root, "packages/ui/src/emoji"), { recursive: true });
    writeFileSync(join(root, "packages/ui/src/index.ts"), "export {};\n");
    writeFileSync(
      join(root, "packages/ui/src/emoji/index.ts"),
      "export function Emoji(): null { return null; }\n",
    );
    writeFileSync(
      join(root, "packages/ui/src/emoji/emoji.specimen.tsx"),
      `import { defineSpecimens } from "../gallery/define-specimens";
export const specimens = defineSpecimens({
  group: "content",
  component: "Emoji",
  platforms: ["web"],
  states: { Default: () => null },
});
`,
    );
    writeFileSync(
      join(root, "packages/ui/src/emoji/unknown.specimen.tsx"),
      `import { defineSpecimens } from "../gallery/define-specimens";
export const specimens = defineSpecimens({
  group: "content",
  component: "UnknownEmojiThing",
  platforms: ["web"],
  states: { Default: () => null },
});
`,
    );

    const errors = checkGallery(root);
    expect(errors.join("\n")).not.toContain("Emoji is not a component export");
    expect(errors.join("\n")).toContain("UnknownEmojiThing is not a component export");
  });
});
