import type { ReactNode } from "react";

import type { ProgressiveBlurProps } from "./progressive-blur.types";

/** The progressive blur band is a native overlay concern; no web screen renders one. */
export function ProgressiveBlur(_props: ProgressiveBlurProps): ReactNode {
  return null;
}
