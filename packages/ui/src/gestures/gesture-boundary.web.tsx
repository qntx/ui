import type { ReactNode } from "react";

import type { GestureBoundaryProps } from "./gesture-boundary.types";

/** Web scrolling and pointer arbitration remain browser-owned. */
export function GestureBoundary({ children }: GestureBoundaryProps): ReactNode {
  return children;
}
