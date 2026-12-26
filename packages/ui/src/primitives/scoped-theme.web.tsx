import type { ReactElement } from "react";

import { ScopedThemeContext } from "./scoped-theme-context";
import type { ScopedThemeProps } from "./scoped-theme.types";

/**
 * Renders `children` with another theme's color tokens: the token selectors match any
 * `[data-theme]` element, and `display: contents` keeps the wrapper out of layout. Document
 * metadata stays root-owned.
 */
export function ScopedTheme({ theme, children }: ScopedThemeProps): ReactElement {
  return (
    <div data-theme={theme} style={{ display: "contents" }}>
      <ScopedThemeContext value={theme}>{children}</ScopedThemeContext>
    </div>
  );
}
