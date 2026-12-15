import {
  useMode as registerMode,
  clampChroma,
  converter,
  formatHex,
  modeLrgb,
  modeOklab,
  modeOklch,
  modeRgb,
  wcagContrast,
  wcagLuminance,
} from "culori/fn";

import type { ColorValue, Platform, ThemeColor, ThemeName, Tokens } from "./schema";

// The tree-shakable culori build registers only the colour spaces the derivation walks through.
registerMode(modeRgb);
registerMode(modeLrgb);
registerMode(modeOklab);
registerMode(modeOklch);

const toOklch = converter("oklch");

function srgbHex(l: number, c: number, h: number): string {
  return formatHex(clampChroma({ mode: "oklch", l, c, h }, "oklch")).toUpperCase();
}

const LIGHTNESS_STEP = 0.005;
const LIGHTNESS_STEPS = 400;

function oklchOf(hex: string): { l: number; c: number; h: number } {
  const color = toOklch(hex);
  if (!color) {
    throw new Error(`unparseable color: ${hex}`);
  }
  return { l: color.l, c: color.c ?? 0, h: color.h ?? 0 };
}

/**
 * `source` moved just far enough to reach `min`:1 against `against`: hue and chroma stay in OKLCH
 * and lightness moves in 0.005 steps, darkening when the reference is lighter and lightening
 * otherwise. A source that already passes comes back unchanged (upper-cased).
 */
export function deriveContrast(source: string, against: string, min: number): string {
  if (wcagContrast(source, against) >= min) {
    return source.toUpperCase();
  }
  const { l, c, h } = oklchOf(source);
  const direction = wcagLuminance(against) > wcagLuminance(source) ? -1 : 1;
  for (let i = 0; i < LIGHTNESS_STEPS; i += 1) {
    const lightness = l + direction * LIGHTNESS_STEP * (i + 1);
    if (lightness <= 0 || lightness >= 1) {
      break;
    }
    const hex = srgbHex(lightness, c, h);
    if (wcagContrast(hex, against) >= min) {
      return hex;
    }
  }
  throw new Error(`cannot reach ${min}:1 for ${source} against ${against}`);
}

/** The WCAG 2.2 contrast ratio of two CSS colours. */
export function contrastRatio(foreground: string, background: string): number {
  return wcagContrast(foreground, background);
}

/** A colour role resolved for one theme and platform. */
export type ResolvedColors = Readonly<Record<string, string>>;

function pick(value: ColorValue, platform: Platform): string {
  return typeof value === "string" ? value : value[platform];
}

/** `table`'s roles resolved for one theme and platform, in table order. */
export function resolveTable(
  table: Readonly<Record<string, ThemeColor>>,
  theme: ThemeName,
  platform: Platform,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(table).map(([key, value]) => [key, pick(value[theme], platform)]),
  );
}

const tint = (hex: string): string => `${hex}1A`;

/**
 * Every colour role for one theme and platform, with the derived roles placed right after their
 * source: `dangerFill` (the palette red at 4.5:1 under white) and the 10% tints of `danger`, `gain`
 * and `warning`.
 */
export function resolveThemeColors(
  tokens: Tokens,
  theme: ThemeName,
  platform: Platform,
): ResolvedColors {
  const base = resolveTable(tokens.colors, theme, platform);
  const derived: Readonly<Record<string, Readonly<Record<string, string>>>> = {
    danger: {
      dangerFill: deriveContrast(tokens.palette.red, tokens.palette.white, 4.5),
      dangerTint: tint(base["danger"] ?? ""),
    },
    gain: { gainTint: tint(base["gain"] ?? "") },
    warning: { warningTint: tint(base["warning"] ?? "") },
  };
  const resolved: Record<string, string> = {};
  for (const [key, value] of Object.entries(base)) {
    resolved[key] = value;
    Object.assign(resolved, derived[key]);
  }
  return resolved;
}
