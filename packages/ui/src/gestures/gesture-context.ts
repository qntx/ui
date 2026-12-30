import { createContext } from "react";
import type { NativeGesture, PanGesture } from "react-native-gesture-handler";

type Relations = {
  pan: PanGesture | undefined;
  pager: NativeGesture | undefined;
};

export const GestureContext = createContext<Relations | undefined>(undefined);
