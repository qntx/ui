import { createContext } from "react";

import type { NativeThemePair } from "../theme";

/**
 * The app brand and theme the outermost `ScopedTheme` captured. A native sheet presents in its own
 * window: its content leaves the view hierarchy a Uniwind scope paints but stays in this React
 * tree, so an overlay opened under `ScopedTheme` would keep that scope's pair — `ActionSheet` wraps
 * its sheet back in the root pair instead.
 */
export const RootThemeContext = createContext<NativeThemePair | undefined>(undefined);
