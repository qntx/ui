import { createContext, use } from "react";

import type { BrandName, ResolvedTheme } from "../theme";

export type ScopedThemePair = {
  theme: ResolvedTheme;
  brand?: BrandName | undefined;
};

export const ScopedThemeContext = createContext<ScopedThemePair | undefined>(undefined);

/** Attributes a local overlay portal copies so it keeps the scoped pair outside the DOM subtree. */
export function useScopedThemePortalAttributes(): Record<string, string> {
  const scoped = use(ScopedThemeContext);
  if (scoped === undefined) {
    return {};
  }
  return {
    "data-theme": scoped.theme,
    ...(scoped.brand === undefined ? {} : { "data-brand": scoped.brand }),
  };
}
