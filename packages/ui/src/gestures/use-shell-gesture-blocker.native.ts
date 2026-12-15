import { use } from "react";
import { useNativeGesture } from "react-native-gesture-handler";
import type { PanGesture as HandlerPanGesture } from "react-native-gesture-handler";

import { ShellGestureContext } from "./shell-gesture-context";
import type { ShellPanBlocker } from "./use-shell-gesture-blocker.types";

/**
 * A native gesture that claims a horizontal scroller's touches ahead of the shell pan, so a
 * carousel or chip-row swipe scrolls its content instead of sliding the reveal card. When the
 * scroller is mounted outside `ShellReveal` the gesture stays inert.
 */
export function useShellGestureBlocker(): ShellPanBlocker {
  const pan = use(ShellGestureContext);
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the context only carries gesture-handler pans on native
  const blocker = pan as HandlerPanGesture | undefined;
  return useNativeGesture({ block: blocker });
}
