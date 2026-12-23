import type { brandNames, colors, themeNames } from "../generated/values";

export {
  brandNames,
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
export type BrandName = (typeof brandNames)[number];
export type ColorRole = keyof (typeof colors)[BrandName][ThemeName];
