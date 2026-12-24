import Color from "colorjs.io";
import { wcagContrast, wcagLuminance } from "culori";
import { describe, expect, it } from "vite-plus/test";

import { contrastViolations } from "../src/contrast";
import { core } from "../src/core";
import { deriveContrast, resolveTable } from "../src/derive";
import type { ThemeName } from "../src/schema";

/** One resolved colour; a missing role is a test failure, not an empty string. */
function color(theme: ThemeName, key: string): string {
  const value = resolveTable(core.brands.meowl.colors, theme, "web")[key];
  if (value === undefined) {
    throw new Error(`no colour ${key}`);
  }
  return value;
}

const THEMES: ReadonlyArray<ThemeName> = ["light", "dark"];

type CoreBrand = keyof typeof core.brands;

function brandColor(brand: CoreBrand, theme: ThemeName, key: string): string {
  const value = resolveTable(core.brands[brand].colors, theme, "web")[key];
  if (value === undefined) {
    throw new Error(`no ${brand} ${theme} colour ${key}`);
  }
  return value;
}

describe("core contrast guarantees (WCAG 2.2)", () => {
  it("keeps every text pair and accent choice in both themes", () => {
    expect(contrastViolations(core)).toStrictEqual([]);
  });

  it("reports a pair that breaks", () => {
    const broken = {
      ...core,
      brands: { meowl: core.brands.meowl },
      contrast: [["fg.muted", "bg.subtle", 21]] as const,
    };
    expect(contrastViolations(broken)).toStrictEqual([
      expect.stringMatching(/^meowl light fg\.muted\/bg\.subtle \d+\.\d+ < 21$/),
      expect.stringMatching(/^meowl dark fg\.muted\/bg\.subtle \d+\.\d+ < 21$/),
    ]);
  });

  it("reports a pair naming an unknown colour", () => {
    const unknown = { ...core, contrast: [["fg.default", "nowhere", 4.5]] as const };
    expect(contrastViolations(unknown)).toContain("meowl light fg.default/nowhere: unknown colour");
  });

  it("keeps white on danger-fill AA", () => {
    expect(wcagContrast("#FFFFFF", color("light", "danger.solid"))).toBeGreaterThanOrEqual(4.5);
    expect(wcagContrast("#FFFFFF", color("dark", "danger.solid"))).toBeGreaterThanOrEqual(4.5);
  });
});

describe("C.8 APCA pair rules", () => {
  const rules = {
    highContrastText: { wcag: 4.5, lc: 75 },
    lowContrastText: { wcag: 4.5, lc: 60 },
    solidContrast: { wcag: 4.5, lc: 75 },
    nonText: { wcag: 3, lc: 30 },
  } as const;
  type PairRule = (typeof rules)[keyof typeof rules];

  const apcaLc = (foreground: string, background: string): number =>
    Math.abs(Color.contrast(background, foreground, "APCA"));
  const pairPasses = (foreground: string, background: string, rule: PairRule): boolean =>
    wcagContrast(foreground, background) >= rule.wcag && apcaLc(foreground, background) >= rule.lc;

  const opaqueBackgrounds = ["bg.canvas", "bg.surface", "bg.subtle", "bg.raised", "bg.muted"];
  const resolvedCases = (Object.keys(core.brands) as CoreBrand[]).flatMap((brand) =>
    THEMES.flatMap((theme) =>
      opaqueBackgrounds.map((background) => ({ brand, theme, background })),
    ),
  );

  it.each(resolvedCases)(
    "resolves $brand $theme fg.default on $background with WCAG and APCA",
    ({ brand, theme, background }) => {
      const foreground = brandColor(brand, theme, "fg.default");
      const surface = brandColor(brand, theme, background);
      expect(pairPasses(foreground, surface, rules.highContrastText)).toBe(true);
    },
  );

  it.each([
    {
      name: "high-contrast text",
      rule: rules.highContrastText,
      pass: ["#0A0A0A", "#FFFFFF"],
      fail: ["#707070", "#FFFFFF"],
    },
    {
      name: "low-contrast text",
      rule: rules.lowContrastText,
      pass: ["#707070", "#FFFFFF"],
      fail: ["#AAAAAA", "#151515"],
    },
    {
      name: "solid contrast",
      rule: rules.solidContrast,
      pass: ["#FFFFFF", "#0A0A0A"],
      fail: ["#707070", "#FFFFFF"],
    },
    {
      name: "non-text contrast",
      rule: rules.nonText,
      pass: ["#636363", "#FFFFFF"],
      fail: ["#636363", "#151515"],
    },
  ] as const)("accepts a passing $name input and rejects a failing one", ({ rule, pass, fail }) => {
    expect(pairPasses(pass[0], pass[1], rule)).toBe(true);
    expect(wcagContrast(fail[0], fail[1])).toBeGreaterThanOrEqual(rule.wcag);
    expect(apcaLc(fail[0], fail[1])).toBeLessThan(rule.lc);
    expect(pairPasses(fail[0], fail[1], rule)).toBe(false);
  });

  it("keeps the WCAG floor when APCA alone would pass", () => {
    expect(wcagContrast("#777777", "#FFFFFF")).toBeLessThan(4.5);
    expect(apcaLc("#777777", "#FFFFFF")).toBeGreaterThanOrEqual(60);
    expect(pairPasses("#777777", "#FFFFFF", rules.lowContrastText)).toBe(false);
  });
});

describe("money colors", () => {
  it.each(THEMES)("derives danger, gain and loss against the darkest floor in %s", (theme) => {
    const sources = {
      light: ["#E12E2A", "#008932", "#E12E2A"],
      dark: ["#FF453A", "#30D158", "#FF453A"],
    }[theme];
    const targets = { light: "bg.canvas", dark: "bg.subtle" } as const;
    const target = color(theme, targets[theme]);
    expect([color(theme, "danger"), color(theme, "gain"), color(theme, "loss")]).toStrictEqual(
      sources.map((source) => deriveContrast(source, target, 4.5)),
    );
  });

  it.each(THEMES)(
    "keeps danger, gain and loss AA on card, surface and both floors in %s",
    (theme) => {
      const { "bg.canvas": base } = core.brands.meowl.wide[theme];
      const ratios = [color(theme, "danger"), color(theme, "gain"), color(theme, "loss")].flatMap(
        (fg) =>
          [
            color(theme, "bg.surface"),
            color(theme, "bg.subtle"),
            color(theme, "bg.canvas"),
            base,
          ].map((bg) => wcagContrast(fg, bg)),
      );
      expect(Math.min(...ratios)).toBeGreaterThanOrEqual(4.5);
    },
  );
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
const ACCENT_CASES = Object.keys(core.brands.meowl.accents).flatMap((name) =>
  THEMES.map((theme) => ({ name: name as keyof typeof core.brands.meowl.accents, theme })),
);

describe("accent choices", () => {
  it.each(ACCENT_CASES)("$name satisfies the accent ratios in $theme", ({ name, theme }) => {
    const accent = core.brands.meowl.accents[name][theme];
    expect(wcagContrast(accent, color(theme, "bg.surface"))).toBeGreaterThanOrEqual(4.5);
    expect(wcagContrast(accent, color(theme, "bg.canvas"))).toBeGreaterThanOrEqual(3);
    expect(wcagContrast(accent, color(theme, "bg.subtle"))).toBeGreaterThanOrEqual(3);
  });

  it("derives the light green and blue literals from the iOS system accents", () => {
    const card = color("light", "bg.surface");
    expect(core.brands.meowl.accents.green.light).toBe(deriveContrast("#34C759", card, 4.5));
    expect(core.brands.meowl.accents.blue.light).toBe(deriveContrast("#007AFF", card, 4.5));
  });

  it("uses the first accent as the accent role in both themes", () => {
    expect(core.brands.meowl.colors["accent.solid"]).toStrictEqual(core.brands.meowl.accents.green);
  });
});
