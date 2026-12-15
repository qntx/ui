import { wcagContrast, wcagLuminance } from "culori";
import { describe, expect, it } from "vite-plus/test";

import { contrastViolations } from "../src/contrast";
import { core } from "../src/core";
import { deriveContrast, resolveThemeColors } from "../src/derive";
import type { ThemeName } from "../src/schema";

/** One resolved colour; a missing role is a test failure, not an empty string. */
function color(theme: ThemeName, key: string): string {
  const value = resolveThemeColors(core, theme, "web")[key];
  if (value === undefined) {
    throw new Error(`no colour ${key}`);
  }
  return value;
}

const THEMES: ReadonlyArray<ThemeName> = ["light", "dark"];

describe("core contrast guarantees (WCAG 2.2)", () => {
  it("keeps every text pair and accent choice in both themes", () => {
    expect(contrastViolations(core)).toStrictEqual([]);
  });

  it("reports a pair that breaks", () => {
    const broken = { ...core, contrast: [["muted", "surface", 21]] as const };
    expect(contrastViolations(broken)).toStrictEqual([
      expect.stringMatching(/^light muted\/surface \d+\.\d+ < 21$/),
      expect.stringMatching(/^dark muted\/surface \d+\.\d+ < 21$/),
    ]);
  });

  it("reports a pair naming an unknown colour", () => {
    const unknown = { ...core, contrast: [["ink", "nowhere", 4.5]] as const };
    expect(contrastViolations(unknown)).toContain("light ink/nowhere: unknown colour");
  });

  it("keeps white on danger-fill AA", () => {
    expect(wcagContrast("#FFFFFF", color("light", "dangerFill"))).toBeGreaterThanOrEqual(4.5);
    expect(wcagContrast("#FFFFFF", color("dark", "dangerFill"))).toBeGreaterThanOrEqual(4.5);
  });
});

describe("money colors", () => {
  it.each(THEMES)("derives gain and loss against surface in %s", (theme) => {
    const sources = { light: ["#008932", "#E12E2A"], dark: ["#30D158", "#FF453A"] }[theme];
    expect([color(theme, "gain"), color(theme, "loss")]).toStrictEqual(
      sources.map((source) => deriveContrast(source, color(theme, "surface"), 4.5)),
    );
  });

  it.each(THEMES)("keeps gain and loss AA on card, surface and the wide floor in %s", (theme) => {
    const { base } = core.wide[theme];
    const ratios = [color(theme, "gain"), color(theme, "loss")].flatMap((fg) =>
      [color(theme, "card"), color(theme, "surface"), base].map((bg) => wcagContrast(fg, bg)),
    );
    expect(Math.min(...ratios)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("deriveContrast", () => {
  it("returns the source unchanged when it already passes", () => {
    expect(deriveContrast("#1d9bf0", "#000000", 4.5)).toBe("#1D9BF0");
  });

  it("darkens toward a lighter reference", () => {
    const derived = deriveContrast("#1D9BF0", "#FFFFFF", 4.5);
    expect(wcagContrast(derived, "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
    expect(wcagLuminance(derived)).toBeLessThan(wcagLuminance("#1D9BF0"));
  });

  it("lightens toward a darker reference", () => {
    const derived = deriveContrast("#536471", "#15202B", 4.5);
    expect(wcagContrast(derived, "#15202B")).toBeGreaterThanOrEqual(4.5);
    expect(wcagLuminance(derived)).toBeGreaterThan(wcagLuminance("#536471"));
  });

  it("throws when the threshold is unreachable", () => {
    expect(() => deriveContrast("#808080", "#808080", 21)).toThrow(/cannot reach/);
  });
});

// SET-ACCENT: accent paints switches, checkmarks and selections (non-text UI, WCAG 1.4.11) and
// `text-accent` status text (WCAG 1.4.3), so every choice is a text colour on card and a non-text
// mark on base/surface.
const ACCENT_CASES = Object.keys(core.accents).flatMap((name) =>
  THEMES.map((theme) => ({ name: name as keyof typeof core.accents, theme })),
);

describe("accent choices", () => {
  it.each(ACCENT_CASES)("$name satisfies the accent ratios in $theme", ({ name, theme }) => {
    const accent = core.accents[name][theme];
    expect(wcagContrast(accent, color(theme, "card"))).toBeGreaterThanOrEqual(4.5);
    expect(wcagContrast(accent, color(theme, "base"))).toBeGreaterThanOrEqual(3);
    expect(wcagContrast(accent, color(theme, "surface"))).toBeGreaterThanOrEqual(3);
  });

  it("derives the light green and blue literals from the iOS system accents", () => {
    const card = color("light", "card");
    expect(core.accents.green.light).toBe(deriveContrast("#34C759", card, 4.5));
    expect(core.accents.blue.light).toBe(deriveContrast("#007AFF", card, 4.5));
  });

  it("uses the first accent as the accent role in both themes", () => {
    expect(core.colors.accent).toStrictEqual(core.accents.green);
  });
});
