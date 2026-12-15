import type { ReactNode } from "react";

import type { BlurTargetRef } from "./blur-target.types";

export type GlassSurfaceProps = {
  className?: string | undefined;
  /** Lets the iOS 26 glass respond to touches on the surface itself; ignored elsewhere. */
  interactive?: boolean | undefined;
  /**
   * Android only: the sampled region this surface blurs — overrides the ambient `useBlurTarget`
   * context for chrome rendered outside the screens (the floating tab bar reads the focused
   * screen's target instead).
   */
  blurTarget?: BlurTargetRef | undefined;
  /**
   * `false` skips the surface's own blur and draws only the tint (plus the top highlight and shadow
   * on Android) — for glass elements that sit over an already-blurred backdrop, where a second
   * sampling pass per element is pure cost.
   */
  blur?: boolean | undefined;
  testID?: string | undefined;
  children?: ReactNode;
};
