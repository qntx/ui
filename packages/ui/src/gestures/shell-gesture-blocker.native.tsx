import type { ReactNode } from "react";
import { GestureDetector } from "react-native-gesture-handler";
import type { NativeGesture as HandlerNativeGesture } from "react-native-gesture-handler";

import type { ShellGestureBlockerProps } from "./shell-gesture-blocker.types";
import { useShellGestureBlocker } from "./use-shell-gesture-blocker";

/** Wraps a horizontal scroller so its swipes win over the shell pan. */
export function ShellGestureBlocker({ children }: ShellGestureBlockerProps): ReactNode {
  const blocker = useShellGestureBlocker();
  if (blocker === undefined) {
    // Native always returns a gesture; the shared return type just cannot see that here.
    return children;
  }
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the hook creates this object with useNativeGesture
  const gesture = blocker as HandlerNativeGesture;
  return <GestureDetector gesture={gesture}>{children}</GestureDetector>;
}
