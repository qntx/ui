import type { ReactElement } from "react";
import { use } from "react";

import { ScopedThemeContext } from "./scoped-theme-context";
import type { ScopedThemeProps } from "./scoped-theme.types";

/**
 * Renders `children` with another theme's color tokens: the token selectors match any
 * `[data-theme]` element, and `display: contents` keeps the wrapper out of layout. A scope inherits
 * the nearest brand unless its own `brand` is set; document metadata stays root-owned.
 */
export function ScopedTheme({ theme, brand, children }: ScopedThemeProps): ReactElement {
  const inherited = use(ScopedThemeContext);
  const effectiveBrand = brand ?? inherited?.brand;
  return (
    <div
      data-theme={theme}
      {...(effectiveBrand === undefined ? {} : { "data-brand": effectiveBrand })}
      style={{ display: "contents" }}
    >
      <ScopedThemeContext value={{ theme, brand: effectiveBrand }}>{children}</ScopedThemeContext>
    </div>
  );
}
