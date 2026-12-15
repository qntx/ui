import { createContext } from "react";

/**
 * MUSIC-MINI: a product-agnostic "tab bar accessory" — a floating surface docked above the platform
 * tab bar (the mini player). Tab layouts provide its measured height so lists clear it through
 * {@link useFloatingTabBarInset}; the dock reports the measure through
 * {@link TabBarAccessoryReporterContext}.
 */
export const TabBarAccessoryContext = createContext(0);

/** The dock's height-report channel — the layout owns the state, the floating accessory feeds it. */
export const TabBarAccessoryReporterContext = createContext<(height: number) => void>(
  () => undefined,
);
