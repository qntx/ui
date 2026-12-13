import { useResolveClassNames } from "uniwind";

import type { TokenColor } from "./token-color.types";

/** Resolves a theme color token for native surfaces; a miss means the theme is broken. */
export const useTokenColor: TokenColor = (className) => {
  const styles = useResolveClassNames(className);
  const color = styles.color ?? styles.backgroundColor ?? styles.borderColor;
  if (color === undefined) {
    throw new Error(`unresolved theme color: ${className}`);
  }
  return color;
};
