import { useEffect, useEffectEvent } from "react";
import type { ReactNode } from "react";

import { colors } from "@qntx/ui-tokens";

import { useSystemDark } from "../hooks/use-system-dark";
import { resolveTheme } from "../theme";
import type { ThemeSyncProps } from "./theme-sync.types";

function applyTheme(resolved: ReturnType<typeof resolveTheme>): void {
  const root = document.documentElement;
  root.dataset["theme"] = resolved;
  root.style.colorScheme = resolved === "light" ? "light" : "dark";
  let meta = document.querySelector('meta[name="theme-color"]');
  if (meta === null) {
    meta = document.createElement("meta");
    meta.setAttribute("name", "theme-color");
    document.head.append(meta);
  }
  meta.setAttribute("content", colors.meowl[resolved]["bg.canvas"]);
}

/**
 * Syncs `<html data-theme>`, color-scheme and the theme-color meta tag, plus `data-accent`
 * (SET-ACCENT) and `data-text-size` (SET-FONT-SIZE), which the generated stylesheet maps onto the
 * accent and text-size tokens.
 */
export function ThemeSync({ theme, accent, textSize, onApplied }: ThemeSyncProps): ReactNode {
  const systemDark = useSystemDark();
  const applied = useEffectEvent((): void => {
    onApplied?.();
  });
  useEffect(() => {
    applyTheme(resolveTheme(theme, systemDark));
    applied();
  }, [theme, systemDark]);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset["accent"] = accent;
    root.dataset["textSize"] = textSize;
  }, [accent, textSize]);
  return null;
}
