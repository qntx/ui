import { displayable } from "culori/fn";

import { srgbHex } from "./derive";
import type { ColorValue, ThemeName, ThemeColor } from "./schema";

export const white = "#FFFFFF";
export const black = "#0A0A0A";
export const unit = 4;

export function alpha(rgb: "white" | "black", opacity: string): string {
  return `rgba(${rgb === "white" ? "255,255,255" : "0,0,0"},${opacity})`;
}

const lightness = {
  light: [undefined, 0.995, 0.97, 0.94, 0.91, 0.87, 0.825, 0.75, 0.61, 0.5, 0.45, 0.455, 0.205],
  dark: [undefined, 0.155, 0.195, 0.23, 0.265, 0.3, 0.365, 0.43, 0.5, 0.76, 0.82, 0.76, 0.94],
} as const;
const chroma = [
  undefined,
  0.003,
  0.01,
  0.025,
  0.045,
  0.065,
  0.09,
  0.12,
  0.15,
  0.18,
  0.18,
  0.14,
  0.05,
] as const;
type Step = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

export function scale(hue: number | "mono", neutral = false): (step: Step) => ThemeColor {
  return (step: Step) => {
    const h = hue === "mono" ? 0 : hue;
    const c = hue === "mono" ? 0 : chroma[step] * (neutral ? 0.1 : 1);
    const sample = (theme: ThemeName): ColorValue => {
      const l = lightness[theme][step];
      const native = srgbHex(l, c, h);
      return displayable({ mode: "oklch", l, c, h })
        ? native
        : { web: `oklch(${l} ${c} ${h})`, native };
    };
    return { light: sample("light"), dark: sample("dark") };
  };
}

export const red = scale(27);
export const grass = scale(145);
export const amber = scale(75);
export const blue = scale(255);
