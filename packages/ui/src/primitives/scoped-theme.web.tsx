import type { ReactElement } from "react";

import type { ScopedThemeProps } from "./scoped-theme.types";

/**
 * Renders `children` with another theme's color tokens: the token selectors match any
 * `[data-theme]` element, and `display: contents` keeps the wrapper out of layout.
 */
export function ScopedTheme({ theme, children }: ScopedThemeProps): ReactElement {
  return (
    <div data-theme={theme} style={{ display: "contents" }}>
      {children}
    </div>
  );
}
