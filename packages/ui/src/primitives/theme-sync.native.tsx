import { useEffectEvent, useLayoutEffect } from "react";
import type { ReactNode } from "react";
import { Appearance, StatusBar } from "react-native";
import { Uniwind } from "uniwind";

import { themeNames } from "@qntx/ui-tokens";

import { accents } from "../generated/tokens.gen";
import { encodeNativeTheme, resolveTheme } from "../theme";
import type { ThemeSyncProps } from "./theme-sync.types";

/**
 * Syncs Uniwind and the status bar with the resolved theme. The system appearance is resolved by us
 * (never Uniwind's own "system"). Uniwind's setTheme forces RN's color scheme for adaptive themes,
 * which freezes `getColorScheme()` and system change events at the override value, so we manage the
 * override ourselves: system mode clears it before reading the real scheme and again after
 * applying; explicit themes pin it so native pickers and the keyboard match.
 *
 * The accent (SET-ACCENT) rewrites the `--color-accent` variable of both Uniwind themes.
 *
 * The theme applies in a layout effect: Uniwind's re-render of every themed view then flushes
 * synchronously in the same JS task as the settings commit, so no frame shows the settings change
 * without the new colors. `onApplied` runs on the next task, once that re-render has committed and
 * its mount is queued on the main thread — the theme cross-fade reveals from there.
 */
export function ThemeSync({
  theme,
  brand = "meowl",
  accent,
  onApplied,
}: ThemeSyncProps): ReactNode {
  const applied = useEffectEvent((): void => {
    onApplied?.();
  });
  useLayoutEffect(() => {
    if (theme !== "system") {
      const resolved = resolveTheme(theme, false);
      Uniwind.setTheme(encodeNativeTheme(brand, resolved));
      Appearance.setColorScheme(resolved);
      StatusBar.setBarStyle(resolved === "light" ? "dark-content" : "light-content");
      const timer = setTimeout(applied);
      return () => {
        clearTimeout(timer);
      };
    }
    const apply = (): void => {
      Appearance.setColorScheme("unspecified");
      const resolved = resolveTheme("system", Appearance.getColorScheme() === "dark");
      Uniwind.setTheme(encodeNativeTheme(brand, resolved));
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
  }, [theme, brand]);
  // SET-ACCENT: both themes' accent variable, so a later theme switch keeps the choice.
  useLayoutEffect(() => {
    for (const name of themeNames) {
      Uniwind.updateCSSVariables(name, { "--color-accent": accents[accent][name] });
    }
  }, [accent]);
  return null;
}
