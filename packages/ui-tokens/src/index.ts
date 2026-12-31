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
export { resolveAccent, resolveAccentTokens } from "./roles";
export type ThemeName = (typeof themeNames)[number];
export type ColorRole = keyof (typeof colors)["web"][ThemeName];
export type {
  AccentChoiceValue,
  AccentChoices,
  AccentDefinition,
  AccentSpec,
  AccentValue,
  Breakpoints,
  PlatformColors,
  ResolvedAccent,
  WideColors,
} from "./schema";
