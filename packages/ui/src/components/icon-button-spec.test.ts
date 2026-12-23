import { describe, expect, it } from "vite-plus/test";

import { iconButton } from "../generated/tokens.gen";
import { iconButtonGlyphClass, resolveIconButton } from "./icon-button-spec";
import type { IconButtonSize } from "./icon-button.types";

const SIZES = Object.keys(iconButton.sizes) as IconButtonSize[];
const SCALE_SIZES = ["lg", "md", "sm", "xs"] as const satisfies ReadonlyArray<IconButtonSize>;

describe("resolveIconButton", () => {
  it.each(SIZES)("maps %s to the token geometry", (size) => {
    const spec = resolveIconButton(size);
    const token = iconButton.sizes[size];
    expect(spec.diameter).toBe(token.diameter);
    expect(spec.glyph).toStrictEqual({ px: token.glyph, stroke: token.stroke });
  });

  it.each(SIZES)("keeps the %s hit area at least 44pt", (size) => {
    const spec = resolveIconButton(size);
    expect(spec.diameter + 2 * spec.hitSlop).toBeGreaterThanOrEqual(iconButton.hitArea);
  });

  it.each(SCALE_SIZES)("keeps the %s glyph-to-circle ratio inside [0.45, 0.55]", (size) => {
    const spec = resolveIconButton(size);
    const ratio = spec.glyph.px / spec.diameter;
    expect(ratio).toBeGreaterThanOrEqual(0.45);
    expect(ratio).toBeLessThanOrEqual(0.55);
  });

  it("keeps the stroke non-increasing as size decreases", () => {
    const order = ["xl", "lg", "md", "sm", "xs"] as const;
    const strokes = order.map((size) => resolveIconButton(size).glyph.stroke);
    expect(strokes).toStrictEqual([...strokes].toSorted((a, b) => b - a));
  });
});

describe("iconButtonGlyphClass", () => {
  it("reads the tone only on plain", () => {
    expect(iconButtonGlyphClass("plain", "ink")).toBe("text-ink");
    expect(iconButtonGlyphClass("plain", "muted")).toBe("text-icon-muted");
    expect(iconButtonGlyphClass("plain", "on-scrim")).toBe("text-on-scrim");
    expect(iconButtonGlyphClass("primary", "muted")).toBe("text-on-primary");
    expect(iconButtonGlyphClass("scrim", "ink")).toBe("text-on-scrim");
  });

  it("inks only the selected muted glyph; every other color is owned by its tone or variant", () => {
    expect(iconButtonGlyphClass("plain", "muted", true)).toBe("text-ink");
    expect(iconButtonGlyphClass("plain", "on-scrim", true)).toBe("text-on-scrim");
    expect(iconButtonGlyphClass("scrim", "ink", true)).toBe("text-on-scrim");
    expect(iconButtonGlyphClass("primary", "muted", true)).toBe("text-on-primary");
  });
});
