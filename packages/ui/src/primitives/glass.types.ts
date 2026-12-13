import type { ReactNode } from "react";

import type { BlurTargetRef } from "./blur-target.types";

export type GlassProps = {
  className?: string | undefined;
  /**
   * Android-only blur source: the native view whose pixels the backdrop samples. iOS and web blur
   * whatever is behind them natively, so they ignore this.
   */
  blurTarget?: BlurTargetRef | undefined;
  testID?: string | undefined;
  children?: ReactNode;
};
