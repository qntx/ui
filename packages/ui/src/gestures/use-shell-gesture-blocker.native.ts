import { use } from "react";
import { useNativeGesture } from "react-native-gesture-handler";

import { ShellGestureContext } from "./shell-gesture-context";
import type { ShellPanBlocker } from "./use-shell-gesture-blocker.types";

/**
 * A native gesture that claims a horizontal scroller's touches ahead of the shell pan, so a
 * carousel or chip-row swipe scrolls its content instead of sliding the reveal card. When the
 * scroller is mounted outside `ShellReveal` the gesture stays inert.
 */
export function useShellGestureBlocker(): ShellPanBlocker {
  const pan = use(ShellGestureContext);
  return useNativeGesture({ block: pan });
}
