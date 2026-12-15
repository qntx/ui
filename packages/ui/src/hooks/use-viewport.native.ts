import { useWindowDimensions } from "react-native";

import type { Viewport } from "./use-viewport.types";

/** The window's size in px and pixel density, live on rotation and resize. */
export function useViewport(): Viewport {
  const { width, height, scale } = useWindowDimensions();
  return { width, height, scale };
}
