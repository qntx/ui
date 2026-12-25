import { useEffectEvent, useLayoutEffect } from "react";
import type { ReactNode } from "react";

import {
  accents as neutralAccents,
  breakpoints as neutralBreakpoints,
  colors as neutralColors,
  wide as neutralWide,
} from "@qntx/ui-tokens";

import { SYSTEM_DARK_QUERY, useMediaQuery, useSystemDark } from "../hooks/use-system-dark";
import { resolveTheme } from "../theme";
import type { ResolvedTheme } from "../theme";
import type { TextSize, ThemeSyncProps, ThemeSyncTokens } from "./theme-sync.types";

const neutralTokens: ThemeSyncTokens = {
  colors: neutralColors,
  wide: neutralWide,
  breakpoints: neutralBreakpoints,
  accents: neutralAccents,
};

function canvas(tokens: ThemeSyncTokens, name: ResolvedTheme, wide: boolean): string {
  const base = tokens.colors.web[name]["bg.canvas"];
  return wide ? (tokens.wide[name]["bg.canvas"] ?? base) : base;
}

function firstPaint(
  theme: ThemeSyncProps["theme"],
  accent: string | undefined,
  textSize: TextSize,
  tokens: ThemeSyncTokens,
  width: string,
): string {
  const data = JSON.stringify({
    theme,
    accent,
    textSize,
    width,
    light: [canvas(tokens, "light", false), canvas(tokens, "light", true)],
    dark: [canvas(tokens, "dark", false), canvas(tokens, "dark", true)],
  }).replaceAll("<", String.raw`\u003c`);
  return `(()=>{const p=${data},root=document.documentElement;
const name=p.theme==="system"?(matchMedia("${SYSTEM_DARK_QUERY}").matches?"dark":"light"):p.theme;
document.documentElement.dataset.theme=name;
root.style.colorScheme=name;
root.dataset.textSize=p.textSize;
if(p.accent===undefined)delete root.dataset.accent;else root.dataset.accent=p.accent;
let meta=document.querySelector('meta[name="theme-color"]');
if(!meta){meta=document.createElement("meta");meta.name="theme-color";document.head.append(meta)}
meta.content=p[name][Number(matchMedia(p.width).matches)]})()`;
}

function applyTheme(
  resolved: ResolvedTheme,
  accent: string | undefined,
  tokens: ThemeSyncTokens,
  textSize: TextSize,
  wideWidth: boolean,
): void {
  const root = document.documentElement;
  root.dataset["theme"] = resolved;
  if (accent === undefined) {
    delete root.dataset["accent"];
  } else {
    root.dataset["accent"] = accent;
  }
  root.dataset["textSize"] = textSize;
  root.style.colorScheme = resolved;
  let meta = document.querySelector('meta[name="theme-color"]');
  if (meta === null) {
    meta = document.createElement("meta");
    meta.setAttribute("name", "theme-color");
    document.head.append(meta);
  }
  meta.setAttribute("content", canvas(tokens, resolved, wideWidth));
}

/**
 * Syncs `<html data-theme>`, color-scheme, the theme-color meta tag, `data-accent` (SET-ACCENT) and
 * `data-text-size` (SET-FONT-SIZE) from one resolved input set. The server script sets all root
 * values before hydration; the layout effect keeps it synchronized afterward, while `onApplied` is
 * deferred to the next task and a stale timer is cancelled when the inputs change.
 */
export function ThemeSync({
  theme,
  accent,
  tokens = neutralTokens,
  textSize,
  onApplied,
}: ThemeSyncProps): ReactNode {
  const systemDark = useSystemDark();
  const width = `(min-width: ${tokens.breakpoints.sm}px)`;
  const wideWidth = useMediaQuery(width);
  const choice = accent !== undefined && Object.hasOwn(tokens.accents, accent) ? accent : undefined;
  const applied = useEffectEvent((): void => {
    onApplied?.();
  });
  useLayoutEffect(() => {
    applyTheme(resolveTheme(theme, systemDark), choice, tokens, textSize, wideWidth);
    const timer = setTimeout(applied);
    return () => {
      clearTimeout(timer);
    };
  }, [theme, systemDark, wideWidth, choice, tokens, textSize]);
  const source = firstPaint(theme, choice, textSize, tokens, width);
  // oxlint-disable-next-line react/no-danger -- JSON data escapes every HTML script delimiter.
  return <script dangerouslySetInnerHTML={{ __html: source }} />;
}
