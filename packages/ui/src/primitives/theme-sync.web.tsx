import { useEffectEvent, useLayoutEffect } from "react";
import type { ReactNode } from "react";

import { colors } from "@qntx/ui-tokens";

import { useSystemDark } from "../hooks/use-system-dark";
import { resolveTheme } from "../theme";
import type { BrandName, ResolvedTheme } from "../theme";
import type { AccentName, TextSize, ThemeSyncProps } from "./theme-sync.types";

function applyTheme(
  brand: BrandName,
  resolved: ResolvedTheme,
  accent: AccentName,
  textSize: TextSize,
): void {
  const root = document.documentElement;
  root.dataset["brand"] = brand;
  root.dataset["theme"] = resolved;
  root.dataset["accent"] = accent;
  root.dataset["textSize"] = textSize;
  root.style.colorScheme = resolved;
  let meta = document.querySelector('meta[name="theme-color"]');
  if (meta === null) {
    meta = document.createElement("meta");
    meta.setAttribute("name", "theme-color");
    document.head.append(meta);
  }
  meta.setAttribute("content", colors[brand][resolved]["bg.canvas"]);
}

/**
 * Syncs `<html data-brand>` and `<html data-theme>`, color-scheme, the theme-color meta tag,
 * `data-accent` (SET-ACCENT) and `data-text-size` (SET-FONT-SIZE) from one resolved input set. The
 * write is a layout effect so the first paint already carries the selected pair; `onApplied` is
 * still deferred to the next task and a stale timer is cancelled when the inputs change.
 */
export function ThemeSync({
  theme,
  brand = "meowl",
  accent,
  textSize,
  onApplied,
}: ThemeSyncProps): ReactNode {
  const systemDark = useSystemDark();
  const applied = useEffectEvent((): void => {
    onApplied?.();
  });
  useLayoutEffect(() => {
    applyTheme(brand, resolveTheme(theme, systemDark), accent, textSize);
    const timer = setTimeout(applied);
    return () => {
      clearTimeout(timer);
    };
  }, [theme, systemDark, brand, accent, textSize]);
  return null;
}
