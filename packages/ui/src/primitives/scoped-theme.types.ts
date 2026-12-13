import type { ReactNode } from "react";

import type { ResolvedTheme } from "../theme";

export type ScopedThemeProps = {
  /** The theme the subtree renders in, whatever the app's theme is. */
  readonly theme: ResolvedTheme;
  readonly children?: ReactNode;
};
