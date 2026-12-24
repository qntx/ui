import type { ReactNode } from "react";

import type { BrandName, ResolvedTheme } from "../theme";

export type ScopedThemeProps = {
  /** The theme the subtree renders in, whatever the app's theme is. */
  readonly theme: ResolvedTheme;
  /** The brand the subtree renders in; omitted inherits the nearest brand. */
  readonly brand?: BrandName | undefined;
  readonly children?: ReactNode;
};
