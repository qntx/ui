import type { ReactNode } from "react";

export type SquircleViewProps = {
  children?: ReactNode;
  /**
   * The radius comes from the caller's `rounded-*` classes (or a native style radius); this view
   * only owns the continuous curve.
   */
  className?: string | undefined;
  testID?: string | undefined;
};
