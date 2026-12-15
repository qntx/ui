import { createContext } from "react";

import type { ColumnBoundaryValue } from "./column-boundary.types";

/** The web-only column collision boundary has no native counterpart — menus are action sheets. */
export const ColumnBoundaryContext = createContext<ColumnBoundaryValue>(undefined);
