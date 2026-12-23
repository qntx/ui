import type { ReactElement, ReactNode } from "react";

import { useScopedThemePortalAttributes } from "./scoped-theme-context";

/**
 * Reparents the scoped brand/theme boundary into a portal without giving it a layout box. The
 * overlay keeps the scope it was opened from even though its DOM leaves that subtree.
 */
export function ScopedThemePortal({ children }: { children?: ReactNode }): ReactElement {
  const attributes = useScopedThemePortalAttributes();
  return (
    <div {...attributes} style={{ display: "contents" }}>
      {children}
    </div>
  );
}
