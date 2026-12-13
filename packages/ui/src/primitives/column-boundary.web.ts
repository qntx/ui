import { createContext } from "react";

import type { ColumnBoundaryValue } from "./column-boundary.types";

/**
 * The shell's main-column element, provided to popovers as their collision boundary so menus opened
 * inside the timeline stay inside the column instead of spilling over the side rails. Unset outside
 * the desktop shell — those menus collide with the viewport instead.
 */
export const ColumnBoundaryContext = createContext<ColumnBoundaryValue<Element>>(undefined);
