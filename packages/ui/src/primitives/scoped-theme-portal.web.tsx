import type { ReactElement } from "react";
import { use } from "react";

import { ScopedThemeContext } from "./scoped-theme-context";
import type { ScopedThemePortalProps } from "./scoped-theme-portal.types";

/**
 * Reparents the scoped theme boundary into a portal without giving it a layout box. The overlay
 * keeps the scope it was opened from even though its DOM leaves that subtree.
 */
export function ScopedThemePortal({ children }: ScopedThemePortalProps): ReactElement {
  const theme = use(ScopedThemeContext);
  return (
    <div {...(theme === undefined ? {} : { "data-theme": theme })} style={{ display: "contents" }}>
      {children}
    </div>
  );
}
