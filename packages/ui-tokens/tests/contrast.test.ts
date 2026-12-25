import Color from "colorjs.io";
import { wcagContrast } from "culori";
import { describe, expect, it } from "vite-plus/test";

import { contrastViolations } from "../src/contrast";
import { core } from "../src/core";
import { resolveTable } from "../src/derive";
import { emitModule } from "../src/emit/module";
import { emitTailwindCss } from "../src/emit/tailwind";
import { emitUniwindCss } from "../src/emit/uniwind";
import type { ThemeName } from "../src/schema";

const THEMES: ReadonlyArray<ThemeName> = ["light", "dark"];
const BACKINGS = ["bg.canvas", "bg.surface", "bg.raised", "bg.subtle", "bg.muted"] as const;
const STATE_FILLS = ["bg.hover", "bg.active"] as const;
const TEXT_ROLES = ["fg.default", "fg.secondary", "fg.muted"] as const;

/** One resolved colour; a missing role is a test failure, not an empty string. */
function color(theme: ThemeName, key: string): string {
  const value = resolveTable(core.theme.colors, theme, "web")[key];
  if (value === undefined) {
    throw new Error(`no colour ${key}`);
  }
  return value;
}

function parseChannels(input: string): [number, number, number, number] {
  const hex = /^#([\da-f]{6})$/i.exec(input);
  if (hex) {
    return [
      Number.parseInt(input.slice(1, 3), 16),
      Number.parseInt(input.slice(3, 5), 16),
      Number.parseInt(input.slice(5, 7), 16),
      1,
    ];
  }
  const rgba = /^rgba\((\d+),(\d+),(\d+),([\d.]+)\)$/.exec(input);
  if (rgba) {
    const [, red, green, blue, alpha] = rgba;
    if (red === undefined || green === undefined || blue === undefined || alpha === undefined) {
      throw new Error(`test compositor cannot parse ${input}`);
    }
    return [Number(red), Number(green), Number(blue), Number(alpha)];
  }
  throw new Error(`test compositor cannot parse ${input}`);
}

/** Source-over compositing of the state fill used by hover, pressed and selected rows. */
function composite(foreground: string, background: string): string {
  const [fgRed, fgGreen, fgBlue, fgAlpha] = parseChannels(foreground);
  const [bgRed, bgGreen, bgBlue, bgAlpha] = parseChannels(background);
  const alpha = fgAlpha + bgAlpha * (1 - fgAlpha);
  const channel = (fgChannel: number, bgChannel: number): number =>
    Math.round((fgChannel * fgAlpha + bgChannel * bgAlpha * (1 - fgAlpha)) / alpha);
  const channels = [channel(fgRed, bgRed), channel(fgGreen, bgGreen), channel(fgBlue, bgBlue)];
  return `#${channels
    .map((channel) => channel.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase()}`;
}

function compositedState(theme: ThemeName, backing: string, state: string): string {
  return composite(color(theme, state), color(theme, backing));
}

describe("core contrast guarantees (WCAG 2.2)", () => {
  it("checks neutral and composited state pairs", () => {
    expect(contrastViolations(core)).toStrictEqual([]);

    const expected = {
      light: {
        "bg.canvas": "#F7F7F7",
        "bg.surface": "#FFFFFF",
        "bg.raised": "#FFFFFF",
        "bg.subtle": "#F2F2F2",
        "bg.muted": "#EDEDED",
        "fg.default": "#171717",
        "fg.secondary": "#404040",
        "fg.muted": "#555555",
        "border.subtle": "rgba(0,0,0,0.06)",
        "border.strong": "rgba(0,0,0,0.10)",
        "border.default": "#737373",
        "focus.ring": "#404040",
        "bg.hover": "rgba(0,0,0,0.04)",
        "bg.active": "rgba(0,0,0,0.08)",
        primary: "#171717",
        primaryHover: "#303030",
        onPrimary: "#FFFFFF",
        danger: "#931C24",
        gain: "#125729",
        warning: "#684200",
        "danger.border": "#B4232B",
        "danger.solid": "#B4232B",
        "danger.contrast": "#FFFFFF",
        "overlay.scrim": "rgba(0,0,0,0.32)",
      },
      dark: {
        "bg.canvas": "#111111",
        "bg.surface": "#171717",
        "bg.raised": "#222222",
        "bg.subtle": "#262626",
        "bg.muted": "#2C2C2C",
        "fg.default": "#F5F5F5",
        "fg.secondary": "#D6D6D6",
        "fg.muted": "#BDBDBD",
        "border.subtle": "rgba(255,255,255,0.08)",
        "border.strong": "rgba(255,255,255,0.12)",
        "border.default": "#999999",
        "focus.ring": "#D6D6D6",
        "bg.hover": "rgba(255,255,255,0.06)",
        "bg.active": "rgba(255,255,255,0.10)",
        primary: "#F5F5F5",
        primaryHover: "#DEDEDE",
        onPrimary: "#111111",
        danger: "#FFBABC",
        gain: "#9EE6AE",
        warning: "#FFDA91",
        "danger.border": "#EC5D5E",
        "danger.solid": "#DE2F39",
        "danger.contrast": "#FFFFFF",
        "overlay.scrim": "rgba(0,0,0,0.56)",
      },
    } as const;
    for (const theme of THEMES) {
      const resolved = resolveTable(core.theme.colors, theme, "web");
      expect(
        Object.fromEntries(Object.keys(expected[theme]).map((key) => [key, resolved[key]])),
      ).toStrictEqual(expected[theme]);
    }

    for (const theme of THEMES) {
      for (const backing of BACKINGS) {
        for (const state of STATE_FILLS) {
          const background = compositedState(theme, backing, state);
          for (const text of TEXT_ROLES) {
            expect(wcagContrast(color(theme, text), background)).toBeGreaterThanOrEqual(4.5);
          }
          expect(wcagContrast(color(theme, "danger.border"), background)).toBeGreaterThanOrEqual(3);
        }

        const line = composite(color(theme, "border.subtle"), color(theme, backing));
        const lineContrast = wcagContrast(line, color(theme, backing));
        expect(lineContrast).toBeGreaterThan(1);
        expect(lineContrast).toBeLessThan(
          wcagContrast(color(theme, "border.default"), color(theme, backing)),
        );
        const labelledEdge = composite(color(theme, "border.strong"), color(theme, backing));
        expect(lineContrast).toBeLessThan(wcagContrast(labelledEdge, color(theme, backing)));
        for (const text of TEXT_ROLES) {
          expect(lineContrast).toBeLessThan(
            wcagContrast(color(theme, text), color(theme, backing)),
          );
        }
      }
    }

    const worst = composite(color("dark", "bg.active"), color("dark", "bg.muted"));
    expect(worst).toBe("#414141");
    expect(wcagContrast(color("dark", "danger.border"), worst)).toBeCloseTo(3.06, 2);
    expect(Math.abs(Color.contrast(worst, color("dark", "danger.border"), "APCA"))).toBeCloseTo(
      31.7,
      1,
    );
    expect(wcagContrast("#FFFFFF", color("dark", "danger.solid"))).toBeCloseTo(4.59, 2);
    expect(Math.abs(Color.contrast(color("dark", "danger.solid"), "#FFFFFF", "APCA"))).toBeCloseTo(
      75.7,
      1,
    );
  });

  it("reports a pair that breaks with its appearance", () => {
    const broken = {
      ...core,
      contrast: [["fg.muted", "bg.subtle", 21]] as const,
    };
    expect(contrastViolations(broken)).toStrictEqual([
      expect.stringMatching(/^light web fg\.muted\/bg\.subtle \d+\.\d+ < 21$/),
      expect.stringMatching(/^light native fg\.muted\/bg\.subtle \d+\.\d+ < 21$/),
      expect.stringMatching(/^dark web fg\.muted\/bg\.subtle \d+\.\d+ < 21$/),
      expect.stringMatching(/^dark native fg\.muted\/bg\.subtle \d+\.\d+ < 21$/),
    ]);
  });

  it("reports a pair naming an unknown colour", () => {
    const unknown = { ...core, contrast: [["fg.default", "nowhere", 4.5]] as const };
    expect(contrastViolations(unknown)).toContain("light web fg.default/nowhere: unknown colour");
  });

  it("checks the resolved platform branches of every pair", () => {
    const theme = {
      ...core.theme,
      colors: {
        ...core.theme.colors,
        "fg.default": {
          light: { web: "#171717", native: "#FFFFFF" },
          dark: "#F5F5F5",
        },
      },
    };
    const broken = { ...core, theme };
    expect(contrastViolations(broken)).toContain("light native fg.default/bg.surface 1.00 < 4.5");
    for (const emit of [emitModule, emitUniwindCss, emitTailwindCss]) {
      expect(() => emit(broken)).toThrow("light native fg.default/bg.surface");
    }
  });

  it("composites a transparent foreground before measuring it", () => {
    const theme = {
      ...core.theme,
      colors: {
        ...core.theme.colors,
        "fg.default": {
          light: "rgba(0,0,0,0.1)",
          dark: "#F5F5F5",
        },
      },
    };
    const broken = { ...core, theme };
    for (const platform of ["web", "native"] as const) {
      expect(contrastViolations(broken)).toContain(
        `light ${platform} fg.default/bg.surface 1.25 < 4.5`,
      );
    }
  });

  it("rejects a pair whose colours cannot be measured", () => {
    for (const colors of [
      {
        ...core.theme.colors,
        "bg.surface": { light: "rgba(255,255,255,0.5)", dark: "#171717" },
      },
      {
        ...core.theme.colors,
        "fg.default": { light: "not-a-color", dark: "#F5F5F5" },
      },
    ]) {
      const broken = {
        ...core,
        contrast: [["fg.default", "bg.surface", 4.5]] as const,
        theme: { ...core.theme, colors },
      };
      expect(contrastViolations(broken)).toContain(
        "light web fg.default/bg.surface: unmeasurable contrast",
      );
    }
  });

  it("checks every effective accent and fallback", () => {
    const ink = core.theme.colors.primary;
    const purple = { ...ink, light: "#5936B8" };
    const colors = { ...core.theme.colors, highlight: { light: "#999999", dark: "#171717" } };
    const contrast = [["accent.solid", "highlight", 4.5]] as const;
    for (const [changes, failure] of [
      [{ colors: { ...colors, primary: purple } }, "light web accent.solid/highlight 2.79"],
      [
        { wide: { light: { primary: purple.light }, dark: {} } },
        "light wide accent.solid/highlight 2.79",
      ],
      [{ accents: { default: purple } }, "light native accent default accent.solid/highlight 2.79"],
      [
        { accents: { copper: purple }, wide: { light: { highlight: purple.light }, dark: {} } },
        "light wide accent copper accent.solid/highlight 1.00",
      ],
      [
        { colors: { ...colors, primary: { ...ink, light: "#FFFFFF" } }, accents: { default: ink } },
        "light web accent fallback/bg.surface 1.00",
      ],
      [
        { wide: { light: { primary: "#FFFFFF" }, dark: {} }, accents: { default: ink } },
        "light wide accent fallback/bg.surface 1.00",
      ],
    ] as const) {
      const theme = { ...core.theme, colors, ...changes };
      const tokens = { ...core, theme, contrast };
      for (const emit of [emitModule, emitTailwindCss, emitUniwindCss]) {
        expect(() => emit(tokens)).toThrow(failure);
      }
    }
  });

  it("rejects invalid colours by key even outside a contrast pair", () => {
    const colors = { ...core.theme.colors, other: { light: "#FFFFFF", dark: "not-a-color" } };
    expect(() => emitModule({ ...core, theme: { ...core.theme, colors } })).toThrow(
      "colors.other.dark",
    );
  });

  it("checks accent pairs against their wide web backings", () => {
    const theme = {
      ...core.theme,
      wide: { light: { "bg.surface": "#171717" }, dark: {} },
      accents: { ink: { light: "#171717", dark: "#F5F5F5" } },
    };
    const broken = { ...core, contrast: [], theme };
    expect(contrastViolations(broken)).toContain("light wide accent ink/bg.surface 1.00 < 4.5");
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

  const resolvedCases = THEMES.flatMap((theme) =>
    BACKINGS.map((background) => ({ theme, background })),
  );

  it.each(resolvedCases)(
    "resolves $theme fg.default on $background with WCAG and APCA",
    ({ theme, background }) => {
      expect(
        pairPasses(color(theme, "fg.default"), color(theme, background), rules.highContrastText),
      ).toBe(true);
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

describe("status colors", () => {
  it.each(THEMES)("keeps danger, gain and loss AA on card, surface and floors in %s", (theme) => {
    const ratios = [color(theme, "danger"), color(theme, "gain"), color(theme, "loss")].flatMap(
      (fg) =>
        [color(theme, "bg.surface"), color(theme, "bg.subtle"), color(theme, "bg.canvas")].map(
          (bg) => wcagContrast(fg, bg),
        ),
    );
    expect(Math.min(...ratios)).toBeGreaterThanOrEqual(4.5);
  });

  it("uses the primary role as the one default accent", () => {
    for (const theme of THEMES) {
      expect(color(theme, "accent.solid")).toBe(color(theme, "primary"));
      expect(color(theme, "accent.fg")).toBe(color(theme, "primary"));
    }
    expect(core.theme.accents).toStrictEqual({});
  });
});
