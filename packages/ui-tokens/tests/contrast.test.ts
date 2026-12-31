import Color from "colorjs.io";
import { wcagContrast } from "culori";
import { describe, expect, it } from "vite-plus/test";

import { contrastViolations } from "../src/contrast";
import { core } from "../src/core";
import {
  deriveAccentFg,
  resolveTable,
  resolveThemeAccents,
  resolveWideOverlay,
  srgbHex,
} from "../src/derive";
import { emitModule } from "../src/emit/module";
import { emitTailwindCss } from "../src/emit/tailwind";
import { emitUniwindCss } from "../src/emit/uniwind";
import { extendTokens } from "../src/extend";
import { resolveAccent, resolveAccentTokens } from "../src/roles";
import type { ThemeName, ThemeTokens } from "../src/schema";
import { declarations, NATIVE_ENTRY, utilities, WEB_ENTRY } from "./support";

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
        "light web accent fallback accent.contrast/accent.solid 1.00",
      ],
      [
        { wide: { light: { primary: "#FFFFFF" }, dark: {} }, accents: { default: ink } },
        "light wide accent fallback accent.contrast/accent.solid 1.00",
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

describe("accent solid vs fg split", () => {
  const splitColors = {
    ...core.theme.colors,
    "bg.canvas": { light: "#F3F3F6", dark: "#050506" },
    "bg.surface": { light: "#FFFFFF", dark: "#1A1A1E" },
    "bg.subtle": { light: "#ECECF0", dark: "#242429" },
    "accent.solid": { light: "#1F62F0", dark: "#2C67EC" },
    "accent.contrast": { light: "#FFFFFF", dark: "#FFFFFF" },
  } as const;

  const splitTheme: ThemeTokens = {
    ...core.theme,
    colors: splitColors,
    accents: {
      cobalt: {
        light: { solid: "#1F62F0", contrast: "#FFFFFF" },
        dark: { solid: "#2C67EC", contrast: "#FFFFFF" },
      },
      shorthand: { light: "#1F62F0", dark: "#2C67EC" },
    },
  };

  it("passes RFC 0008 dark theme on web and native across authoring forms", async () => {
    const { "accent.fg": _omitted, ...colorsWithoutFg } = splitColors;
    const themeWithoutFg: ThemeTokens = { ...splitTheme, colors: colorsWithoutFg };

    for (const theme of [splitTheme, themeWithoutFg]) {
      const tokens = { ...core, theme };
      expect(contrastViolations(tokens)).toStrictEqual([]);

      const webCss = emitTailwindCss(tokens);
      const nativeCss = emitUniwindCss(tokens);
      const moduleSource = emitModule(tokens);
      expect(moduleSource).toContain('"solid": "#2C67EC"');
      expect(moduleSource).toContain('"fg": "#3E7BFF"');
      expect(moduleSource).toContain('"contrast": "#FFFFFF"');

      expect(wcagContrast("#2C67EC", "#FFFFFF")).toBeCloseTo(4.93, 2);
      expect(wcagContrast("#1F62F0", "#FFFFFF")).toBeCloseTo(5.17, 2);
      const darkDerivedFg = resolveTable(theme.colors, "dark", "web")["accent.fg"];
      const lightDerivedFg = resolveTable(theme.colors, "light", "web")["accent.fg"];
      expect(darkDerivedFg).toBe("#3E7BFF");
      expect(wcagContrast(darkDerivedFg!, "#1A1A1E")).toBeGreaterThanOrEqual(4.5);
      expect(wcagContrast(darkDerivedFg!, "#1A1A1E")).toBeCloseTo(4.53, 2);
      expect(lightDerivedFg).toBe("#1F62F0");

      expect(webCss).toContain("--qntx-dark-accent-solid:");
      expect(webCss).toContain("--qntx-dark-accent-fg: var(--qntx-choice-dark-fg, #3E7BFF);");
      expect(webCss).toContain(
        "--qntx-dark-accent-contrast: var(--qntx-choice-dark-contrast, #FFFFFF);",
      );
      expect(webCss).toContain('[data-accent="cobalt"]');
      expect(webCss).toContain("--qntx-choice-dark: #2C67EC;");
      expect(webCss).toContain("--qntx-choice-dark-fg: #3E7BFF;");
      expect(webCss).toContain("--qntx-choice-dark-contrast: #FFFFFF;");

      const probeClasses = [
        "text-accent",
        "text-accent-fg",
        "bg-accent",
        "bg-accent-solid",
        "text-accent-contrast",
      ];
      const compiledWeb = await utilities(
        `${WEB_ENTRY.replace('@import "./generated/tailwind.css";', "")}\n${webCss}`,
        probeClasses,
      );
      expect(declarations(compiledWeb, "text-accent")).toContain("color: var(--qntx-accent-fg);");
      expect(declarations(compiledWeb, "text-accent-fg")).toContain(
        "color: var(--qntx-accent-fg);",
      );
      expect(declarations(compiledWeb, "bg-accent")).toContain(
        "background-color: var(--qntx-accent);",
      );
      expect(declarations(compiledWeb, "bg-accent-solid")).toContain(
        "background-color: var(--qntx-accent-solid);",
      );
      expect(declarations(compiledWeb, "text-accent-contrast")).toContain(
        "color: var(--qntx-accent-contrast);",
      );

      const compiledNative = await utilities(
        `${NATIVE_ENTRY.replace('@import "./generated/uniwind.css";', "")}\n${nativeCss}`,
        probeClasses,
      );
      expect(declarations(compiledNative, "text-accent")).toContain(
        "color: var(--text-color-accent);",
      );
      expect(declarations(compiledNative, "bg-accent")).toContain(
        "background-color: var(--color-accent);",
      );
      expect(declarations(compiledNative, "bg-accent-solid")).toContain(
        "background-color: var(--color-accent-solid);",
      );
      expect(declarations(compiledNative, "text-accent-contrast")).toContain(
        "color: var(--color-accent-contrast);",
      );
      const darkVariant = nativeCss.split("@variant dark {")[1]?.split("}")[0];
      expect(darkVariant).toContain("--color-accent: #2C67EC;");
      expect(darkVariant).toContain("--color-accent-solid: #2C67EC;");
      expect(darkVariant).toContain("--color-accent-fg: #3E7BFF;");
      expect(darkVariant).toContain("--text-color-accent: #3E7BFF;");
      expect(darkVariant).toContain("--color-accent-contrast: #FFFFFF;");
    }
  });

  it("throws when solid vs contrast falls below 4.5", () => {
    const cases: ReadonlyArray<readonly [string, ThemeTokens, string]> = [
      [
        "base theme",
        {
          ...splitTheme,
          colors: {
            ...splitColors,
            "accent.solid": { light: "#1F62F0", dark: "#7BA4FF" },
          },
          accents: {},
        },
        "dark web accent fallback accent.contrast/accent.solid 2.44 < 4.5",
      ],
      [
        "structured accent choice",
        {
          ...splitTheme,
          accents: {
            bad: {
              light: "#1F62F0",
              dark: { solid: "#7BA4FF", contrast: "#FFFFFF" },
            },
          },
        },
        "dark web accent bad accent.contrast/accent.solid 2.44 < 4.5",
      ],
      [
        "string shorthand accent choice",
        {
          ...splitTheme,
          accents: {
            bad: { light: "#1F62F0", dark: "#7BA4FF" },
          },
        },
        "dark web accent bad accent.contrast/accent.solid 2.44 < 4.5",
      ],
    ];
    for (const [, theme, message] of cases) {
      const tokens = { ...core, theme };
      for (const emit of [emitModule, emitTailwindCss, emitUniwindCss]) {
        expect(() => emit(tokens)).toThrow(message);
      }
    }
  });

  it("throws when explicit fg fails 4.5 against bg.surface", () => {
    const cases: ReadonlyArray<readonly [string, ThemeTokens, string]> = [
      [
        "base theme explicit fg",
        {
          ...splitTheme,
          colors: {
            ...splitColors,
            "accent.fg": { light: "#1F62F0", dark: "#2C67EC" },
          },
          accents: {},
        },
        "dark web accent fallback/bg.surface 3.52 < 4.5",
      ],
      [
        "structured accent explicit fg",
        {
          ...splitTheme,
          accents: {
            bad: {
              light: "#1F62F0",
              dark: { solid: "#2C67EC", fg: "#2C67EC", contrast: "#FFFFFF" },
            },
          },
        },
        "dark web accent bad/bg.surface 3.52 < 4.5",
      ],
    ];
    for (const [, theme, message] of cases) {
      const tokens = { ...core, theme };
      for (const emit of [emitModule, emitTailwindCss, emitUniwindCss]) {
        expect(() => emit(tokens)).toThrow(message);
      }
    }
  });

  it("keeps default neutral theme and legacy string accents working", () => {
    expect(contrastViolations(core)).toStrictEqual([]);
    const legacy = { copper: { light: "#8A4B16", dark: "#F2A35E" } } as const;
    expect(resolveAccent(legacy, "copper", "light", "#171717")).toBe("#8A4B16");
    expect(resolveAccent(legacy, "copper", "dark", "#F5F5F5")).toBe("#F2A35E");
    expect(
      resolveAccentTokens(legacy, "copper", "light", {
        solid: "#171717",
        fg: "#171717",
        contrast: "#FFFFFF",
      }),
    ).toStrictEqual({ solid: "#8A4B16", fg: "#8A4B16", contrast: "#FFFFFF" });
    expect(
      resolveAccentTokens(legacy, "copper", "dark", {
        solid: "#F5F5F5",
        fg: "#F5F5F5",
        contrast: "#111111",
      }),
    ).toStrictEqual({ solid: "#F2A35E", fg: "#F2A35E", contrast: "#111111" });
    const legacyTokens = { ...core, theme: { ...core.theme, accents: legacy } };
    expect(contrastViolations(legacyTokens)).toStrictEqual([]);
  });

  const checkDerivedAccentProperty = (): {
    checked: number;
    malformed: string[];
    belowFloor: string[];
    changedPassing: string[];
  } => {
    const surfaces = ["#1A1A1E", "#171717", "#050506", "#FFFFFF", "#F3F3F6"];
    const malformed: string[] = [];
    const belowFloor: string[] = [];
    const changedPassing: string[] = [];
    let checked = 0;
    for (const surface of surfaces) {
      for (const l of [0.15, 0.35, 0.55, 0.75, 0.9]) {
        for (const c of [0, 0.08, 0.16, 0.24]) {
          for (let h = 0; h < 360; h += 30) {
            checked += 1;
            const solid = srgbHex(l, c, h);
            const fg = deriveAccentFg(solid, surface);
            if (!/^#[\dA-F]{6}$/.test(fg)) {
              malformed.push(`${solid} on ${surface} -> ${fg}`);
            }
            const fgContrast = wcagContrast(fg, surface);
            if (fgContrast < 4.5) {
              belowFloor.push(`${solid} on ${surface} -> ${fg} (${fgContrast.toFixed(2)})`);
            }
            if (wcagContrast(solid, surface) >= 4.5 && fg !== solid) {
              changedPassing.push(`${solid} on ${surface} -> ${fg}`);
            }
          }
        }
      }
    }
    return { checked, malformed, belowFloor, changedPassing };
  };

  it("property: deriveAccentFg always achieves >= 4.5 and preserves passing solids", () => {
    const result = checkDerivedAccentProperty();
    expect(result.checked).toBe(1200);
    expect(result.malformed).toStrictEqual([]);
    expect(result.belowFloor).toStrictEqual([]);
    expect(result.changedPassing).toStrictEqual([]);
  });

  const extractWideBlock = (css: string): string =>
    (css.split("@media (min-width: 500px)").at(-1) ?? "").split("\n}\n")[0] ?? "";

  const accentFgFor = (theme: ThemeTokens, name: string): string =>
    resolveThemeAccents(theme)[name]?.dark.fg ?? "";

  const wideAccentFgFor = (theme: ThemeTokens): string =>
    resolveWideOverlay(theme, "dark")["accent.fg"] ?? "";

  it("wraps wide accent.fg and accent.contrast overrides in choice variables without duplicates", () => {
    const theme: ThemeTokens = {
      ...splitTheme,
      wide: {
        light: {},
        dark: {
          "bg.canvas": "#101013",
          "accent.fg": "#5CA0FF",
          "accent.contrast": "#FFFFFF",
        },
      },
      accents: {
        green: {
          light: { solid: "#008932", contrast: "#FFFFFF" },
          dark: { solid: "#30D158", contrast: "#171717" },
        },
      },
    };
    const tokens = extendTokens(core, { theme });
    for (const scope of ["all", "extension"] as const) {
      const wideBlock = extractWideBlock(emitTailwindCss(tokens, scope));
      expect(wideBlock).toContain("--qntx-dark-accent-fg: var(--qntx-choice-dark-fg, #5CA0FF);");
      expect(wideBlock).not.toContain("--qntx-dark-accent-fg: #5CA0FF;");
      expect(wideBlock.match(/--qntx-dark-accent-fg:/g)).toHaveLength(1);
      expect(wideBlock).toContain(
        "--qntx-dark-accent-contrast: var(--qntx-choice-dark-contrast, #FFFFFF);",
      );
      expect(wideBlock).not.toContain("--qntx-dark-accent-contrast: #FFFFFF;");
      expect(wideBlock.match(/--qntx-dark-accent-contrast:/g)).toHaveLength(1);
    }
  });

  it("derives accent.fg across wide bg.surface overrides while preserving explicit pins", () => {
    const { "accent.fg": _omitted, ...colorsWithoutFg } = splitColors;
    const theme: ThemeTokens = {
      ...splitTheme,
      colors: {
        ...colorsWithoutFg,
        "bg.surface": { light: "#FFFFFF", dark: "#101013" },
      },
      wide: {
        light: {},
        dark: { "bg.surface": "#1F1F24" },
      },
      accents: {
        blue: {
          light: "#1F62F0",
          dark: { solid: "#2C67EC", contrast: "#FFFFFF" },
        },
      },
    };
    const tokens = extendTokens(core, { theme });
    expect(contrastViolations(tokens)).toStrictEqual([]);

    const blueFg = accentFgFor(theme, "blue");
    expect(wcagContrast(blueFg, "#101013")).toBeGreaterThanOrEqual(4.5);
    expect(wcagContrast(blueFg, "#1F1F24")).toBeGreaterThanOrEqual(4.5);

    const wideFg = wideAccentFgFor(theme);
    expect(wcagContrast(wideFg, "#1F1F24")).toBeGreaterThanOrEqual(4.5);

    const wideBlock = extractWideBlock(emitTailwindCss(tokens, "extension"));
    expect(wideBlock).toContain(`--qntx-dark-accent-fg: var(--qntx-choice-dark-fg, ${wideFg});`);
    expect(wideBlock).not.toContain(`--qntx-dark-accent-fg: ${wideFg};`);

    const pinnedTokens = {
      ...core,
      theme: {
        ...theme,
        colors: {
          ...theme.colors,
          "accent.fg": { light: "#1F62F0", dark: "#2C67EC" },
        },
      },
    };
    expect(contrastViolations(pinnedTokens)).toContain(
      "dark wide accent fallback/bg.surface 3.33 < 4.5",
    );
  });
});
