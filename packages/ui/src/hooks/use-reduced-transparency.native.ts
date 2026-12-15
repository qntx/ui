import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

import type { UseReducedTransparency } from "./use-reduced-transparency.types";

/**
 * IOS's Reduce Transparency setting, live — `reduceTransparencyChanged` is iOS-only and Android
 * resolves the query to false (no OS equivalent), so this just reports the iOS state.
 */
export const useReducedTransparency: UseReducedTransparency = () => {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const current = await AccessibilityInfo.isReduceTransparencyEnabled();
        if (live) {
          setEnabled(current);
        }
      } catch {
        // The accessibility module is absent under jest — stay at the default.
      }
    })();
    const subscription = AccessibilityInfo.addEventListener(
      "reduceTransparencyChanged",
      setEnabled,
    );
    return () => {
      live = false;
      subscription.remove();
    };
  }, []);
  return enabled;
};
