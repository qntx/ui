import type { ReactNode } from "react";
import type { StyleProp, ViewStyle } from "react-native";

export type SquircleViewProps = {
  children?: ReactNode;
  /**
   * The radius comes from the caller's `rounded-*` classes (or a native style radius); this view
   * only owns the continuous curve.
   */
  className?: string | undefined;
  testID?: string | undefined;
  /** Native only: additional host view style; ignored on web. */
  style?: StyleProp<ViewStyle> | undefined;
};
