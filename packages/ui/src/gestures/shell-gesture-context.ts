import { createContext } from "react";
import type { PanGesture } from "react-native-gesture-handler";

/**
 * The focused screen's horizontal swipe that in-page horizontal scrollers must win over — the tab
 * shell's reveal pan on the tab roots, the profile's About swipe on the profile page; `undefined`
 * elsewhere. Scrollers read it through `useShellGestureBlocker` so their native drag blocks it
 * instead of sliding the reveal card. Type-only on web — nothing consumes it there.
 */
export const ShellGestureContext = createContext<PanGesture | undefined>(undefined);
