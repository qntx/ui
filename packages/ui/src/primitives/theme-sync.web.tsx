import { useEffectEvent, useLayoutEffect } from "react";
import type { ReactNode } from "react";

import { accents as neutralAccents, colors as neutralColors } from "@qntx/ui-tokens";

import { useSystemDark } from "../hooks/use-system-dark";
import { resolveTheme } from "../theme";
import type { ResolvedTheme } from "../theme";
import type { TextSize, ThemeSyncProps, ThemeSyncTokens } from "./theme-sync.types";

const neutralTokens: ThemeSyncTokens = { colors: neutralColors, accents: neutralAccents };

function applyTheme(
  resolved: ResolvedTheme,
  accent: string | undefined,
  tokens: ThemeSyncTokens,
  textSize: TextSize,
): void {
  const root = document.documentElement;
  root.dataset["theme"] = resolved;
  if (accent !== undefined && Object.hasOwn(tokens.accents, accent)) {
    root.dataset["accent"] = accent;
  } else {
    delete root.dataset["accent"];
  }
  root.dataset["textSize"] = textSize;
  root.style.colorScheme = resolved;
  let meta = document.querySelector('meta[name="theme-color"]');
  if (meta === null) {
    meta = document.createElement("meta");
    meta.setAttribute("name", "theme-color");
    document.head.append(meta);
  }
  meta.setAttribute("content", tokens.colors.web[resolved]["bg.canvas"]);
}

/**
 * Syncs `<html data-theme>`, color-scheme, the theme-color meta tag, `data-accent` (SET-ACCENT) and
 * `data-text-size` (SET-FONT-SIZE) from one resolved input set. The write is a layout effect so the
 * first paint already carries the selected appearance; `onApplied` is still deferred to the next
 * task and a stale timer is cancelled when the inputs change.
 */
export function ThemeSync({
  theme,
  accent,
  tokens = neutralTokens,
  textSize,
  onApplied,
}: ThemeSyncProps): ReactNode {
  const systemDark = useSystemDark();
  const applied = useEffectEvent((): void => {
    onApplied?.();
  });
  useLayoutEffect(() => {
    applyTheme(resolveTheme(theme, systemDark), accent, tokens, textSize);
    const timer = setTimeout(applied);
    return () => {
      clearTimeout(timer);
    };
  }, [theme, systemDark, accent, tokens, textSize]);
  return null;
}
