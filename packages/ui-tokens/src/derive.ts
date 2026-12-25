import {
  useMode as registerMode,
  clampChroma,
  formatHex,
  modeLrgb,
  modeOklab,
  modeOklch,
  modeRgb,
  wcagContrast,
  blend,
  parse,
} from "culori/fn";

import type { ColorValue, Platform, ThemeColor, ThemeName } from "./schema";

// The tree-shakable culori build registers only the colour spaces the derivation walks through.
registerMode(modeRgb);
registerMode(modeLrgb);
registerMode(modeOklab);
registerMode(modeOklch);

export function srgbHex(l: number, c: number, h: number): string {
  return formatHex(clampChroma({ mode: "oklch", l, c, h }, "oklch")).toUpperCase();
}

/**
 * The WCAG 2.2 contrast ratio of two CSS colours. A transparent foreground is first composited
 * over the background; a transparent background has no single measurable colour and is NaN.
 */
export function contrastRatio(foreground: string, background: string): number {
  try {
    const backdrop = parse(background);
    const source = parse(foreground);
    if (backdrop === undefined || source === undefined || (backdrop.alpha ?? 1) < 1) {
      return Number.NaN;
    }
    const composited = blend([background, foreground], "normal", "rgb");
    return wcagContrast(composited, background);
  } catch {
    return Number.NaN;
  }
}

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
