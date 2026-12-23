import { createContext } from "react";

import type { BrandName, ResolvedTheme } from "../theme";

export type ScopedThemePair = {
  theme: ResolvedTheme;
  brand?: BrandName | undefined;
};

export const ScopedThemeContext = createContext<ScopedThemePair | undefined>(undefined);

/** Attributes a local overlay portal copies so it keeps the scoped pair outside the DOM subtree. */
export function scopedThemePortalAttributes(
  scoped: ScopedThemePair | undefined,
): Record<string, string> {
  if (scoped === undefined) {
    return {};
  }
  if (scoped.brand === undefined) {
    return { "data-theme": scoped.theme };
  }
  return { "data-theme": scoped.theme, "data-brand": scoped.brand };
}
