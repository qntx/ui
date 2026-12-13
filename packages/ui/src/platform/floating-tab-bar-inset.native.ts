import { use } from "react";
import { Platform } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import {
  FLOATING_TAB_BAR,
  IOS_TAB_BAR_SYSTEM_INSET,
  IOS_TAB_BAR_TOAST_CLEARANCE,
  ScrollChromeContext,
} from "../scroll/scroll-chrome";
import type { FloatingTabBarInset } from "./floating-tab-bar-inset.types";
import { TabBarAccessoryContext } from "./tab-bar-accessory";

/**
 * The bottom clearance list content needs under the platform's tab bar — the Android floating bar's
 * height, bottom margin and navigation-bar inset, or iOS's top-up over the system's own tab-bar
 * inset — and 0 where no tab bar overlays content (screens outside the `(tabs)` layout, web). The
 * padding stays constant while the bar hides, so scrolling never jumps. Reads the inset context
 * directly so lists outside a SafeAreaProvider (tests) still render.
 */
export function useFloatingTabBarInset(): FloatingTabBarInset {
  const insets = use(SafeAreaInsetsContext);
  const chrome = use(ScrollChromeContext);
  const accessory = use(TabBarAccessoryContext);
  if (chrome === undefined) {
    return accessory;
  }
  if (Platform.OS === "android") {
    return (
      accessory + FLOATING_TAB_BAR.height + FLOATING_TAB_BAR.marginBottom + (insets?.bottom ?? 0)
    );
  }
  // NativeTabs exposes no bar height to JS — the iOS 26 bar's top edge sits a measured 50pt above
  // the home-indicator inset (IOS_TAB_BAR_TOAST_CLEARANCE). The system already auto-insets scroll
  // content by IOS_TAB_BAR_SYSTEM_INSET inside the tab controller, so top it up to the bar's top
  // edge plus the Android floating bar's bottom margin instead of adding the full clearance.
  return (
    accessory +
    Math.max(
      FLOATING_TAB_BAR.marginBottom,
      IOS_TAB_BAR_TOAST_CLEARANCE +
        (insets?.bottom ?? 0) -
        IOS_TAB_BAR_SYSTEM_INSET +
        FLOATING_TAB_BAR.marginBottom,
    )
  );
}
