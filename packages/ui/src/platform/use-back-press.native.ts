import { useEffect, useEffectEvent } from "react";
import { BackHandler } from "react-native";

import type { UseBackPress } from "./use-back-press.types";

export const useBackPress: UseBackPress = (enabled, onBack) => {
  const back = useEffectEvent(onBack);
  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      back();
      return true;
    });
    return () => {
      subscription.remove();
    };
  }, [enabled]);
};
