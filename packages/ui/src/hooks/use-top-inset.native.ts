import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { TopInset } from "./use-top-inset.types";

/** The status-bar height, live on rotation and inset changes. */
export function useTopInset(): TopInset {
  return useSafeAreaInsets().top;
}
