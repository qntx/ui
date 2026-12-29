import { createContext } from "react";
import type { NativeGesture, PanGesture } from "react-native-gesture-handler";

export const GestureContext = createContext<{
  pan?: PanGesture | undefined;
  pager?: NativeGesture | undefined;
}>({});
