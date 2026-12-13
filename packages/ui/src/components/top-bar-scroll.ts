import { createContext, use } from "react";

import type { TopBarList } from "./top-bar.types";

/** The owning TopBar's scroll contract, consumed automatically by the shared scroll primitives. */
export const TopBarScrollContext = createContext<TopBarList | undefined>(undefined);

/**
 * The nearest TopBar's animated state and content inset for chrome that must ride or clear it, such
 * as the home new-posts pill.
 */
export function useTopBar():
  | {
      readonly hidden: TopBarList["hidden"];
      readonly scrollOffset: TopBarList["scrollOffset"];
      readonly contentPaddingTop: TopBarList["contentPaddingTop"];
    }
  | undefined {
  const topBar = use(TopBarScrollContext);
  return topBar === undefined
    ? undefined
    : {
        hidden: topBar.hidden,
        scrollOffset: topBar.scrollOffset,
        contentPaddingTop: topBar.contentPaddingTop,
      };
}
