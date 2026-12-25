import type { ReactElement } from "react";
import { use } from "react";
import { ScopedTheme as UniwindScopedTheme, useUniwind } from "uniwind";

import { RootThemeContext } from "./root-theme-context";
import type { ScopedThemeProps } from "./scoped-theme.types";

/**
 * Renders `children` with another theme's color tokens (Uniwind scoped theme) and records the root
 * app theme: the outermost scope reads it from `useUniwind`, nested scopes pass it through.
 */
export function ScopedTheme({ theme, children }: ScopedThemeProps): ReactElement {
  const captured = use(RootThemeContext);
  const { theme: activeTheme } = useUniwind();
  const root = captured ?? activeTheme;
  return (
    <UniwindScopedTheme theme={theme}>
      <RootThemeContext value={root}>{children}</RootThemeContext>
    </UniwindScopedTheme>
  );
}
