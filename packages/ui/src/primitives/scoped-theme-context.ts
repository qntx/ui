import { createContext } from "react";

import type { BrandName, ResolvedTheme } from "../theme";

export type ScopedThemePair = {
  theme: ResolvedTheme;
  brand?: BrandName | undefined;
};

export const ScopedThemeContext = createContext<ScopedThemePair | undefined>(undefined);
