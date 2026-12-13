import { createContext, useContext, useEffect } from "react";
import type { SharedValue } from "react-native-reanimated";

/**
 * The tab bar's hide-on-scroll signal: 0 keeps the bar shown, 1 slides it away — Android's floating
 * bar and iOS's NativeTabs alike. The `(tabs)` layout provides the shared value; the scrollable
 * primitives feed it on the UI thread through `scrollChromeStep`. Outside the tab shell there is no
 * provider, so consumers must tolerate `undefined`.
 */
export const ScrollChromeContext = createContext<SharedValue<number> | undefined>(undefined);

/**
 * Whether a foreground screen is suppressing the tab bar outright (the chat list's edit mode swaps
 * the bar for its own action row). The tab layouts provide it; unlike the scroll-hide signal,
 * suppression wins under reduced motion and screen readers because the action bar replaces the
 * bar.
 */
export const TabBarSuppressedContext = createContext(false);

/**
 * The shell's setter for `TabBarSuppressedContext`. `useSuppressTabBar` is the only writer; the
 * layouts own the state. No provider → the hook is a no-op (tests, panes outside the tab shell).
 */
export const TabBarSuppressionContext = createContext<((active: boolean) => void) | undefined>(
  undefined,
);

/** Whether the tab bar is suppressed — for the bars themselves, which render nothing then. */
export function useTabBarSuppressed(): boolean {
  return useContext(TabBarSuppressedContext);
}

/**
 * Suppresses the platform tab bar while `active`: the shell hides the bar for as long as the caller
 * needs its slot — an edit-mode action bar, a transient overlay. Releasing the hook (or
 * deactivating) restores the bar. Without a provider nothing happens.
 */
export function useSuppressTabBar(active: boolean): void {
  const setSuppressed = useContext(TabBarSuppressionContext);
  useEffect(() => {
    if (!active || setSuppressed === undefined) {
      return undefined;
    }
    setSuppressed(true);
    return () => {
      setSuppressed(false);
    };
  }, [active, setSuppressed]);
}

/** The floating bar's fixed geometry, shared by the bar and the content clearance it needs. */
export const FLOATING_TAB_BAR = {
  height: 64,
  marginX: 16,
  marginBottom: 8,
} as const;

/**
 * IOS 26's system tab bar measured on an iPhone 17 Pro at 3x: a 62pt capsule inset 21pt from the
 * left, right and bottom screen edges (top edge 83pt above the screen bottom); NativeTabs exposes
 * none of it to JS.
 */
export const IOS_TAB_BAR = {
  height: 62,
  marginX: 21,
  marginBottom: 21,
} as const;

/**
 * The clearance a toast needs above iOS's system tab bar. NativeTabs and react-native-screens
 * expose no tab-bar height or bottom-inset contribution to JS, so this stays a measured constant:
 * the iOS 26 bar's top edge sits ~50pt above the home-indicator inset (84pt from the screen bottom
 * on an iPhone 17 Pro).
 */
export const IOS_TAB_BAR_TOAST_CLEARANCE = 50;

/**
 * The bottom content inset iOS already applies to a scroll view inside the NativeTabs controller —
 * the system's own contribution for the bar's safe-area region, measured ~62pt on an iPhone 17 Pro
 * and reachable from no JS API. `useFloatingTabBarInset` tops it up rather than duplicating it.
 */
export const IOS_TAB_BAR_SYSTEM_INSET = 62;

/**
 * The platform tab bar's frame: Android's floating bar is `FLOATING_TAB_BAR`; everywhere else the
 * iOS proportions apply — on iOS they are the measured system bar, and on the web the drawer
 * overlay covers its tab bar anyway so the capsule simply reuses them.
 */
export function tabBarFrame(os: string): { height: number; marginX: number; marginBottom: number } {
  return os === "android" ? FLOATING_TAB_BAR : IOS_TAB_BAR;
}

/**
 * The bottom offset a toast needs on a `(tabs)` screen to clear the platform's tab bar: Android's
 * floating bar is derived from `FLOATING_TAB_BAR` (its safe-area contribution is already covered by
 * the toast host's own bottom inset), iOS's system bar uses the measured clearance. Other platforms
 * have no tab bar overlay and need no offset.
 */
export function tabBarToastOffset(os: string): number {
  if (os === "android") {
    return FLOATING_TAB_BAR.height + FLOATING_TAB_BAR.marginBottom;
  }
  if (os === "ios") {
    return IOS_TAB_BAR_TOAST_CLEARANCE;
  }
  return 0;
}

/** Points of travel in one direction that flip the bar: down hides it, up reveals it. */
const FLIP_TRAVEL = 12;

/**
 * Advances the chrome signal one scroll tick. `traveled` accumulates the travel since the scroll
 * last changed direction (positive down, negative up): twelve points down hide the bar, twelve up
 * reveal it, and reaching the top always shows it. The symmetric threshold keeps a momentum
 * scroll's sub-point jitter from flipping the bar back and forth mid-animation. A worklet so
 * `List`, `ScrollView` and the home header can drive it inside Reanimated scroll handlers.
 */
export function scrollChromeStep(
  hidden: SharedValue<number>,
  traveled: SharedValue<number>,
  offset: number,
  delta: number,
): void {
  "worklet";
  if (offset <= 0) {
    traveled.set(0);
    hidden.set(0);
    return;
  }
  const previous = traveled.get();
  const next = Math.sign(previous) === Math.sign(delta) ? previous + delta : delta;
  traveled.set(next);
  if (next > FLIP_TRAVEL) {
    hidden.set(1);
  } else if (next < -FLIP_TRAVEL) {
    hidden.set(0);
  }
}
