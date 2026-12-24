import type { ReactElement } from "react";
import { use } from "react";

import { ScopedThemeContext } from "./scoped-theme-context";
import type { ScopedThemePortalProps } from "./scoped-theme-portal.types";

/**
 * Reparents the scoped brand/theme boundary into a portal without giving it a layout box. The
 * overlay keeps the scope it was opened from even though its DOM leaves that subtree.
 */
export function ScopedThemePortal({ children }: ScopedThemePortalProps): ReactElement {
  const scoped = use(ScopedThemeContext);
  const attributes: Record<string, string> =
    scoped === undefined
      ? {}
      : scoped.brand === undefined
        ? { "data-theme": scoped.theme }
        : { "data-theme": scoped.theme, "data-brand": scoped.brand };
  return (
    <div {...attributes} style={{ display: "contents" }}>
      {children}
    </div>
  );
}
