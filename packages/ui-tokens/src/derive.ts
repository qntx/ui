import {
  useMode as registerMode,
  clampChroma,
  formatHex,
  modeLrgb,
  modeOklab,
  modeOklch,
  modeRgb,
  wcagContrast,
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

/** The WCAG 2.2 contrast ratio of two CSS colours. */
export function contrastRatio(foreground: string, background: string): number {
  return wcagContrast(foreground, background);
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
