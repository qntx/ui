import { Children, createContext, use } from "react";
import type { ReactNode } from "react";

/**
 * `true` below the outermost Text element. A nested Text inherits its ancestor's font size — inline
 * spans like hashtags, mentions and links keep the surrounding size — instead of taking the
 * primitive's `text-body` default. An explicit size class still applies.
 */
export const TextAncestorContext = createContext(false);

/** Whether this Text renders inside another Text, skipping the default size class. */
export function useNestedText(): boolean {
  return use(TextAncestorContext);
}

/**
 * Whether children can contain a nested Text. Plain strings and numbers never do, so a text-only
 * Text keeps its `children` prop untouched instead of gaining a provider wrapper.
 */
export function canNestText(children: ReactNode): boolean {
  return Children.toArray(children).some((child) => typeof child === "object");
}
