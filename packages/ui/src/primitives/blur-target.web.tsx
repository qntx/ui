import type { ReactElement } from "react";

import type {
  BlurTargetProps,
  BlurTargetProviderProps,
  ScreenBlurTargetProps,
} from "./blur-target.types";

// The Dimezis blur target is a native-only concern; on the web these are inert passthroughs and
// the shared context file's hooks resolve to `undefined` on their own.
/** Provides the scope for one sampled region — wrap the whole screen subtree in it. */
export function BlurTargetProvider({ children }: BlurTargetProviderProps): ReactElement {
  return <>{children}</>;
}

/**
 * The sampled region: content rendered inside it is what the scope's glass surfaces blur. The
 * context resets for descendants — they sit inside the sampled pixels and could only ever sample
 * their own ancestor.
 */
export function BlurTarget({ children }: BlurTargetProps): ReactElement {
  return <>{children}</>;
}

/**
 * Mounts the sampled region the shell's floating chrome blurs — each screen wraps its content in
 * one and registers its ref into the chrome slot while it is focused, so the tab bar always samples
 * the screen on top. Stacked registration keeps the covered screen's ref underneath a pushed
 * screen's, restoring it on pop.
 */
export function ChromeBlurTargetProvider({ children }: BlurTargetProviderProps): ReactElement {
  return <>{children}</>;
}

export function ScreenBlurTarget({ children }: ScreenBlurTargetProps): ReactElement {
  return <>{children}</>;
}
