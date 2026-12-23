export type ThemePreference = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

/** `system` follows the OS; an explicit choice pins the theme regardless. */
export function resolveTheme(theme: ThemePreference, systemDark: boolean): ResolvedTheme {
  if (theme === "system") {
    return systemDark ? "dark" : "light";
  }
  return theme;
}

export function nativeScheme(theme: ResolvedTheme | `qntx-${ResolvedTheme}`): ResolvedTheme {
  return theme === "light" || theme === "qntx-light" ? "light" : "dark";
}
