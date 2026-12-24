import type { ReactNode } from "react";

import type { ScopedThemePortalProps } from "./scoped-theme-portal.types";

/** Native overlay windows stay in the React tree, so their Uniwind scope needs no DOM boundary. */
export function ScopedThemePortal({ children }: ScopedThemePortalProps): ReactNode {
  return children;
}
