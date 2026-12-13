import type { ReactNode } from "react";

import type { NativeStyle } from "../host.types";

export type SquircleViewProps = {
  children?: ReactNode;
  /**
   * The radius comes from the caller's `rounded-*` classes (or a native style radius); this view
   * only owns the continuous curve.
   */
  className?: string | undefined;
  testID?: string | undefined;
  /** Native only: additional host view style; ignored on web. */
  style?: NativeStyle | undefined;
};
