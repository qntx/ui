// Shared jest stand-in for uniwind: the real module resolves classes through a native theme
// runtime jest never initializes, so colour utilities would come back as empty styles. Resolve
// bg-*/text-*/border-* (with optional /alpha) against the generated light-scheme tokens instead;
// anything else yields no style keys, matching uniwind's answer for a class it cannot resolve.
import { colors } from "@qntx/ui-tokens";

import { withAlpha } from "../src/primitives/alpha";

const COLOR_PROPS: Record<string, string> = {
  bg: "backgroundColor",
  border: "borderColor",
  text: "color",
};

const token = (name: string): string | undefined => {
  const camel = name.replaceAll(/-([a-z])/g, (_match, char: string) => char.toUpperCase());
  return (colors.light as Record<string, string>)[camel];
};

export function useResolveClassNames(className: string): Record<string, unknown> {
  const style: Record<string, unknown> = {};
  for (const cls of className.split(/\s+/u)) {
    const match = /^(bg|border|text)-([\w-]+?)(?:\/(\d+))?$/u.exec(cls);
    if (match === null) {
      continue;
    }
    const color = token(match[2] ?? "");
    if (color === undefined) {
      continue;
    }
    const prop = COLOR_PROPS[match[1] ?? ""];
    if (prop === undefined) {
      continue;
    }
    style[prop] = match[3] === undefined ? color : withAlpha(color, Number(match[3]) / 100);
  }
  return style;
}

export function useUniwind(): { theme: "light" } {
  return { theme: "light" };
}

export function withUniwind<T>(component: T): T {
  return component;
}

export const Uniwind = {
  setTheme: (_theme: string): void => undefined,
  updateCSSVariables: (_theme: string, _variables: Record<string, string>): void => undefined,
};

/** Scoped themes only swap tokens at runtime; the jest stand-in renders the subtree as is. */
export function ScopedTheme({ children }: { theme: string; children?: unknown }): unknown {
  return children;
}
