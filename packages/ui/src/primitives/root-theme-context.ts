import { createContext } from "react";

import type { ResolvedTheme } from "../theme";

/**
 * The app theme the outermost `ScopedTheme` captured. A native sheet presents in its own window:
 * its content leaves the view hierarchy a Uniwind scope paints but stays in this React tree, so an
 * overlay opened under `ScopedTheme` would keep that scope's theme — `ActionSheet` wraps its sheet
 * back in this theme instead.
 */
export const RootThemeContext = createContext<ResolvedTheme | undefined>(undefined);
