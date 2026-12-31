import { useEffectEvent, useLayoutEffect } from "react";
import type { ReactNode } from "react";
import { Appearance, StatusBar } from "react-native";
import { Uniwind } from "uniwind";

import {
  accents as neutralAccents,
  breakpoints as neutralBreakpoints,
  colors as neutralColors,
  resolveAccentTokens,
  themeNames,
  wide as neutralWide,
} from "@qntx/ui-tokens";

import { resolveTheme } from "../theme";
import type { ThemeSyncProps, ThemeSyncTokens } from "./theme-sync.types";

const neutralTokens: ThemeSyncTokens = {
  colors: neutralColors,
  wide: neutralWide,
  breakpoints: neutralBreakpoints,
  accents: neutralAccents,
};

/**
 * Syncs Uniwind and the status bar with the resolved theme. The system appearance is resolved by us
 * (never Uniwind's own "system"). Uniwind's setTheme forces RN's color scheme for adaptive themes,
 * which freezes `getColorScheme()` and system change events at the override value, so we manage the
 * override ourselves: system mode clears it before reading the real scheme and again after
 * applying; explicit themes pin it so native pickers and the keyboard match.
 *
 * The accent (SET-ACCENT) rewrites the `--color-accent` variable of both Uniwind themes. An unknown
 * choice writes the theme's primary, which is also the generated stylesheet's default.
 *
 * The theme applies in a layout effect: Uniwind's re-render of every themed view then flushes
 * synchronously in the same JS task as the settings commit, so no frame shows the settings change
 * without the new colors. `onApplied` runs on the next task, once that re-render has committed and
 * its mount is queued on the main thread — the theme cross-fade reveals from there.
 */
export function ThemeSync({
  theme,
  accent,
  tokens = neutralTokens,
  onApplied,
}: ThemeSyncProps): ReactNode {
  const applied = useEffectEvent((): void => {
    onApplied?.();
  });
  useLayoutEffect(() => {
    if (theme !== "system") {
      Uniwind.setTheme(theme);
      StatusBar.setBarStyle(theme === "light" ? "dark-content" : "light-content");
      const timer = setTimeout(applied);
      return () => {
        clearTimeout(timer);
      };
    }
    const apply = (): void => {
      Appearance.setColorScheme("unspecified");
      const resolved = resolveTheme("system", Appearance.getColorScheme() === "dark");
      Uniwind.setTheme(resolved);
      Appearance.setColorScheme("unspecified");
      StatusBar.setBarStyle(resolved === "light" ? "dark-content" : "light-content");
    };
    apply();
    const timer = setTimeout(applied);
    const subscription = Appearance.addChangeListener(apply);
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [theme]);
  // SET-ACCENT: both themes' accent variables, so a later theme switch keeps the choice.
  useLayoutEffect(() => {
    for (const name of themeNames) {
      const palette = tokens.colors.native[name];
      const neutral = neutralColors.native[name];
      const solid =
        palette["accent.solid"] !== undefined && palette["accent.solid"] !== neutral["accent.solid"]
          ? palette["accent.solid"]
          : palette.primary;
      const fg =
        palette["accent.fg"] !== undefined && palette["accent.fg"] !== neutral["accent.fg"]
          ? palette["accent.fg"]
          : solid;
      const contrast =
        palette["accent.contrast"] !== undefined &&
        palette["accent.contrast"] !== neutral["accent.contrast"]
          ? palette["accent.contrast"]
          : (palette["onPrimary"] ?? neutral["accent.contrast"]);
      const resolved = resolveAccentTokens(tokens.accents, accent, name, {
        solid,
        fg,
        contrast,
      });
      Uniwind.updateCSSVariables(name, {
        "--color-accent": resolved.solid,
        "--color-accent-solid": resolved.solid,
        "--color-accent-fg": resolved.fg,
        "--text-color-accent": resolved.fg,
        "--color-accent-contrast": resolved.contrast,
      });
    }
  }, [accent, tokens]);
  return null;
}
