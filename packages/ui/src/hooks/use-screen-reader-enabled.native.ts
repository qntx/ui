import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

import type { ScreenReaderEnabled } from "./use-screen-reader-enabled.types";

/** Live screen-reader state: resolves the current OS setting, then tracks `screenReaderChanged`. */
export const useScreenReaderEnabled: ScreenReaderEnabled = () => {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    let live = true;
    void (async () => {
      const current = await AccessibilityInfo.isScreenReaderEnabled();
      if (live) {
        setEnabled(current);
      }
    })();
    const subscription = AccessibilityInfo.addEventListener("screenReaderChanged", setEnabled);
    return () => {
      live = false;
      subscription.remove();
    };
  }, []);
  return enabled;
};
