import type { BrandName } from "@qntx/ui-tokens";

export type { BrandName } from "@qntx/ui-tokens";

export type ThemePreference = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

export const nativeThemeNames = {
  meowl: { light: "light", dark: "dark" },
  qntx: { light: "qntx-light", dark: "qntx-dark" },
} as const;

export type NativeThemeName = (typeof nativeThemeNames)[BrandName][ResolvedTheme];
export type NativeThemePair = {
  brand: BrandName;
  theme: ResolvedTheme;
};

/** `system` follows the OS; an explicit choice pins the theme regardless. */
export function resolveTheme(theme: ThemePreference, systemDark: boolean): ResolvedTheme {
  if (theme === "system") {
    return systemDark ? "dark" : "light";
  }
  return theme;
}

export function encodeNativeTheme(brand: BrandName, theme: ResolvedTheme): NativeThemeName {
  return nativeThemeNames[brand][theme];
}

export function decodeNativeTheme(theme: NativeThemeName): NativeThemePair {
  if (theme === nativeThemeNames.qntx.light) {
    return { brand: "qntx", theme: "light" };
  }
  if (theme === nativeThemeNames.qntx.dark) {
    return { brand: "qntx", theme: "dark" };
  }
  return { brand: "meowl", theme };
}

/** The light/dark appearance a native surface uses, never the brand-qualified Uniwind name. */
export function nativeScheme(theme: NativeThemeName): ResolvedTheme {
  return decodeNativeTheme(theme).theme;
}
