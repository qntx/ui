import type { BlurView } from "expo-blur";
import type { ComponentProps, ReactNode } from "react";

export type GlassProps = {
  className?: string | undefined;
  /**
   * Android-only blur source: the native view whose pixels the backdrop samples. iOS and web blur
   * whatever is behind them natively, so they ignore this.
   */
  blurTarget?: ComponentProps<typeof BlurView>["blurTarget"];
  testID?: string | undefined;
  children?: ReactNode;
};
