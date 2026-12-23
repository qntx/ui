import type { ReactElement } from "react";
import { use } from "react";
import { ScopedTheme as UniwindScopedTheme, useUniwind } from "uniwind";

import { nativeScheme } from "../theme";
import { RootThemeContext } from "./root-theme-context";
import type { ScopedThemeProps } from "./scoped-theme.types";

/**
 * Renders `children` with another theme's color tokens (Uniwind scoped theme) and records the root
 * app theme: the outermost scope reads it from `useUniwind`, nested scopes pass it through.
 */
export function ScopedTheme({ theme, children }: ScopedThemeProps): ReactElement {
  const captured = use(RootThemeContext);
  const { theme: appTheme } = useUniwind();
  const root = captured ?? nativeScheme(appTheme);
  return (
    <UniwindScopedTheme theme={appTheme.startsWith("qntx-") ? `qntx-${theme}` : theme}>
      <RootThemeContext value={root}>{children}</RootThemeContext>
    </UniwindScopedTheme>
  );
}
