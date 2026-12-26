import { createContext } from "react";
import type { ReactNode } from "react";

// A presented sheet owns its own accessibility window.
export const SheetMarker = createContext<ReactNode>(null);
