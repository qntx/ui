import type { ReactNode } from "react";

import type {
  BlurTargetProps,
  BlurTargetProviderProps,
  ScreenBlurTargetProps,
} from "./blur-target.types";

// The Dimezis blur target is a native-only concern; on the web these are inert passthroughs and
// the shared context file's hooks resolve to `undefined` on their own.
export function BlurTargetProvider({ children }: BlurTargetProviderProps): ReactNode {
  return children;
}

export function BlurTarget({ children }: BlurTargetProps): ReactNode {
  return children;
}

export function ChromeBlurTargetProvider({ children }: BlurTargetProviderProps): ReactNode {
  return children;
}

export function ScreenBlurTarget({ children }: ScreenBlurTargetProps): ReactNode {
  return children;
}
