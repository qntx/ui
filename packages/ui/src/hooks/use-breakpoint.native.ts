import { useWindowDimensions } from "react-native";

import { breakpoints } from "@qntx/ui-tokens";

import type { Breakpoint } from "./use-breakpoint.types";

export function useBreakpoint(): Breakpoint {
  const { width } = useWindowDimensions();
  if (width >= breakpoints.xl) {
    return "xl";
  }
  if (width >= breakpoints.lg) {
    return "lg";
  }
  if (width >= breakpoints.md) {
    return "md";
  }
  if (width >= breakpoints.sm) {
    return "sm";
  }
  return "base";
}
