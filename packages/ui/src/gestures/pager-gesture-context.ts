import { createContext } from "react";
import type { NativeGesture, PanGesture } from "react-native-gesture-handler";

/**
 * The enclosing pager's scroll gesture; in-page drags such as the stream's scrubber list it as a
 * `block` relation so they never pull the pager to the next page. `undefined` outside a pager —
 * type-only on web where nothing consumes it.
 */
export const PagerGestureContext = createContext<NativeGesture | PanGesture | undefined>(undefined);
