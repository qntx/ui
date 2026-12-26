import type { colors, themeNames } from "../generated/values";

export {
  accents,
  breakpoints,
  colors,
  cornerRadiusFactor,
  fontScale,
  motion,
  radii,
  sizes,
  themeNames,
  typography,
  wide,
} from "../generated/values";
export { resolveAccent } from "./roles";
export type ThemeName = (typeof themeNames)[number];
export type ColorRole = keyof (typeof colors)["web"][ThemeName];
export type { AccentChoices, Breakpoints, PlatformColors, WideColors } from "./schema";
