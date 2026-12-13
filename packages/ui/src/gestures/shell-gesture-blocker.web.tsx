import type { ReactNode } from "react";

import type { ShellGestureBlockerProps } from "./shell-gesture-blocker.types";

/** Web stub — there is no shell pan on web, so the blocker renders its child untouched. */
export function ShellGestureBlocker({ children }: ShellGestureBlockerProps): ReactNode {
  return children;
}
