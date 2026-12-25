import type { colors, themeNames } from "../generated/values";

export {
  accents,
  colors,
  cornerRadiusFactor,
  fontScale,
  motion,
  radii,
  sizes,
  themeNames,
  typography,
} from "../generated/values";
export type ThemeName = (typeof themeNames)[number];
export type ColorRole = keyof (typeof colors)["web"][ThemeName];
export type { AccentChoices, PlatformColors } from "./schema";
