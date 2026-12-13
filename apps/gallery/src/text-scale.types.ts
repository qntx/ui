import type { ReactNode } from "react";

export type TextScaleFrameProps = {
  /** `"largest"` scales the frame's text tokens like the biggest accessibility text size. */
  scale: "default" | "largest";
  children?: ReactNode;
};
