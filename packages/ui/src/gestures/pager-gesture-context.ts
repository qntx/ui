import { createContext } from "react";

import type { NativeGesture } from "../host.types";

/**
 * The enclosing pager's scroll gesture; in-page drags such as the stream's scrubber list it as a
 * `block` relation so they never pull the pager to the next page. `undefined` outside a pager —
 * type-only on web where nothing consumes it.
 */
export const PagerGestureContext = createContext<NativeGesture | undefined>(undefined);
