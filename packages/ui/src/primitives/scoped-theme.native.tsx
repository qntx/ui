import type { ReactElement } from "react";
import { use } from "react";
import { ScopedTheme as UniwindScopedTheme, useUniwind } from "uniwind";

import { decodeNativeTheme, encodeNativeTheme } from "../theme";
import { RootThemeContext } from "./root-theme-context";
import type { ScopedThemeProps } from "./scoped-theme.types";

/**
 * Renders `children` with another theme's color tokens (Uniwind scoped theme) and records the root
 * app pair: the outermost scope reads it from `useUniwind`, nested scopes pass it through. A scope
 * inherits the nearest brand unless its own `brand` is set.
 */
export function ScopedTheme({ theme, brand, children }: ScopedThemeProps): ReactElement {
  const captured = use(RootThemeContext);
  const { theme: activeTheme } = useUniwind();
  const active = decodeNativeTheme(activeTheme);
  const root = captured ?? active;
  return (
    <UniwindScopedTheme theme={encodeNativeTheme(brand ?? active.brand, theme)}>
      <RootThemeContext value={root}>{children}</RootThemeContext>
    </UniwindScopedTheme>
  );
}
