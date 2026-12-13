import { useEffect, useEffectEvent } from "react";

import type { UseBackPress } from "./use-back-press.types";

export const useBackPress: UseBackPress = (enabled, onBack) => {
  const back = useEffectEvent(onBack);
  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      // An open dialog handles its own Escape first.
      if (event.key === "Escape" && !event.defaultPrevented) {
        back();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [enabled]);
};
