import { createContext, use, useEffect, useEffectEvent } from "react";

import type { AppHref } from "../media/source";

export type Navigation = {
  push: (href: AppHref) => void;
  replace: (href: AppHref) => void;
  /**
   * Ends the current flow on Home: unwinds every screen above the root shell, modals included,
   * instead of stacking a second shell on top of them.
   */
  home: () => void;
  /** Updates the current route's query in place: no history entry, no transition. */
  setSearch: (href: AppHref) => void;
  back: () => void;
  canGoBack: () => boolean;
  preload: (href: AppHref) => void;
  /**
   * Registers an open overlay so the platform's "back" (browser history back) closes the topmost
   * overlay first by calling `onBack`. The returned release function unregisters the overlay when
   * it closes by any other means.
   */
  pushOverlay: (onBack: () => void) => () => void;
};

/**
 * Back action for screens that must always offer a way out (X always shows the back arrow): history
 * back when possible, otherwise a replace to the parent route so a cold-started deep link such as
 * /settings/appearance lands on the hub instead of trapping the user. The history is read on press:
 * reading navigation state while the screen renders is stale on native.
 */
export function backOrParent(navigation: Navigation, parentHref: AppHref): () => void {
  return () => {
    if (navigation.canGoBack()) {
      navigation.back();
    } else {
      navigation.replace(parentHref);
    }
  };
}

export const NavigationContext = createContext<Navigation | undefined>(undefined);

export function useNavigation(): Navigation {
  const navigation = use(NavigationContext);
  if (navigation === undefined) {
    throw new Error("useNavigation() must be used inside a <NavigationContext> provider");
  }
  return navigation;
}

/**
 * Registers `onBack` with the platform's overlay stack while `open` — dialogs and drawers use it so
 * a browser back press closes the open surface before leaving the page.
 */
export function useOverlayBackPress(open: boolean, onBack: () => void): void {
  const navigation = useNavigation();
  const back = useEffectEvent(onBack);
  useEffect(() => {
    if (!open) {
      return undefined;
    }
    return navigation.pushOverlay(back);
  }, [open, navigation]);
}
