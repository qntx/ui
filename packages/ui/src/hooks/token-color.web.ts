import type { TokenColor } from "./token-color.types";

/** Native-only helper — web primitives paint the same tokens through CSS classes. */
export const useTokenColor: TokenColor = (className) => {
  throw new Error(`useTokenColor is native-only: ${className}`);
};
