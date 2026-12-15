import { resolve } from "node:path";

import { describe, expect, it } from "vite-plus/test";

import { checkGroundTruth, splitVariants, utilityFamily } from "./class-ground-truth.ts";

const root = resolve(import.meta.dirname, "..");
const occurrence = (className: string) => ({
  file: "packages/ui/src/widget.tsx",
  line: 1,
  col: 1,
  className,
});

describe("class ground truth", () => {
  it("accepts a utility the real web and native entries compile", async () => {
    await expect(checkGroundTruth(root, [occurrence("flex")])).resolves.toStrictEqual([]);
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
