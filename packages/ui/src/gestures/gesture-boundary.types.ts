import type { ReactNode } from "react";

import type { NativeGesture, PanGesture } from "../host.types";

export type GestureBoundaryProps = {
  pan?: PanGesture | undefined;
  pager?: NativeGesture | undefined;
  children: ReactNode;
};
