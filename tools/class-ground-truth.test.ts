import { resolve } from "node:path";

import { describe, expect, it } from "vite-plus/test";

import {
  checkGroundTruth,
  PLATFORM_ENTRIES,
  splitVariants,
  utilityFamily,
} from "./class-ground-truth.ts";

const root = resolve(import.meta.dirname, "..");
const occurrence = (className: string) => ({
  file: "packages/ui/src/widget.tsx",
  line: 1,
  col: 1,
  className,
});

describe("class ground truth", () => {
  it("accepts a utility the real web and native entries compile", async () => {
    await expect(
      checkGroundTruth(
        root,
        ["flex", "text-body", "text-code", "text-display", "text-body/5"].map(occurrence),
      ),
    ).resolves.toStrictEqual([]);
  });

  it("rejects arbitrary weight, tracking and family declarations on a type role", async () => {
    const web = {
      base: resolve(root, "packages/ui"),
      css: `@import "tailwindcss"; @import "./css/web.css";
        @utility text-body { font-weight: 900; letter-spacing: 8px; font-family: var(--font-mono); }`,
    };
    const violations = await checkGroundTruth(root, [occurrence("text-body")], {
      ...PLATFORM_ENTRIES,
      web,
    });
    expect(violations.map(({ reason }) => reason).toSorted()).toStrictEqual([
      "emits font-family on web, outside the font-size family",
      "emits font-weight on web, outside the font-size family",
      "emits letter-spacing on web, outside the font-size family",
    ]);
  });

  it("rejects a class neither platform compiles", async () => {
    const violations = await checkGroundTruth(root, [occurrence("definitely-not-a-class")]);
    expect(violations.map((violation) => violation.reason)).toStrictEqual([
      "compiles to nothing on web",
      "compiles to nothing on native",
    ]);
  });

  it("splits platform variants and recognises utility families", () => {
    expect(splitVariants("web:hover:bg-card")).toStrictEqual({
      variants: ["web", "hover"],
      utility: "bg-card",
    });
    expect(utilityFamily("bg-card")).toBe("color");
    expect(utilityFamily("text-body")).toBe("font-size");
  });
});
