import type { ReactElement } from "react";
import { ScopedTheme as UniwindScopedTheme, useUniwind } from "uniwind";

import type { ScopedThemePortalProps } from "./scoped-theme-portal.types";

/**
 * Carries the active Uniwind pair into a native overlay window. Most windows stay in the React
 * tree, where this is an idempotent nested scope; Android TrueSheet windows can drop that scope, so
 * the boundary has to travel with the content itself.
 */
export function ScopedThemePortal({ children }: ScopedThemePortalProps): ReactElement {
  const { theme } = useUniwind();
  return <UniwindScopedTheme theme={theme}>{children}</UniwindScopedTheme>;
}
