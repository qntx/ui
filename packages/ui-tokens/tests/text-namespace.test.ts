import { describe, expect, it } from "vite-plus/test";

import { classPolicy } from "../src/class-policy";
import { core } from "../src/core";
import { emitTailwindCss } from "../src/emit/tailwind";
import { extendTokens } from "../src/extend";
import { declarations, NATIVE_ENTRY, utilities, WEB_ENTRY } from "./support";

// `text-base` once collided with the `base` semantic color — Tailwind resolves the shared `text-*`
// namespace as a color, so the 15px font size was silently unreachable on web AND native (Uniwind
// compiles with the same Tailwind engine). The size token is `body`; `base` stays a color. These
// tests pin both sides of that split.
describe("text-* namespace collisions", () => {
  it("has no name shared by the text-size and semantic-color namespaces", () => {
    expect(classPolicy(core).textColorCollisions).toStrictEqual([]);
  });

  it("refuses to emit an extension whose typography reuses a colour name", () => {
    const tokens = extendTokens(core, { typography: { ink: { size: 15, lineHeight: 20 } } });
    expect(() => emitTailwindCss(tokens)).toThrow(/"ink" exist in both/);
  });

  it("keeps base a color and body the 15px size", () => {
    const policy = classPolicy(core);
    expect(policy.semanticColorNames.has("base")).toBe(true);
    expect(policy.textSizes.has("base")).toBe(false);
    expect(policy.textSizes.has("body")).toBe(true);
  });
});

describe("the compiled default Text size", () => {
  it("emits the 15px/20px font size for text-body and never a color, on web and native", async () => {
    for (const [entry, size, lineHeight] of [
      // Web sizes scale with the SET-FONT-SIZE multiplier; native follows the system text size.
      [
        WEB_ENTRY,
        "calc(0.9375rem * var(--qntx-text-scale))",
        "calc(1.25rem * var(--qntx-text-scale))",
      ],
      [NATIVE_ENTRY, "15px", "20px"],
    ] as const) {
      const css = await utilities(entry, ["text-body", "text-base"]);
      const body = declarations(css, "text-body");
      expect(body).toContain("font-size: var(--text-body)");
      expect(body).toContain("line-height:");
      expect(body).not.toContain("color:");
      const base = declarations(css, "text-base");
      expect(base).toContain("color:");
      expect(base).not.toContain("font-size");
      expect(css).toContain(`--text-body: ${size};`);
      expect(css).toContain(`--text-body--line-height: ${lineHeight};`);
    }
  });
});
