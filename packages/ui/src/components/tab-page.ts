import { createContext, use, useState } from "react";
import type { ReactNode } from "react";

import type { TabPage } from "./tab-pager.types";

type TabPageContextValue = {
  owner: boolean;
  /** The pager's shared header block, rendered by each page's `TabPagerHeader`. */
  header: ReactNode;
  /** This copy of the header is the one on screen. */
  headerShown: boolean;
  /** The offset a page inherits when it mounts — read once, at its mount. */
  inheritOffset: () => number;
  onScrollOffset: (offsetY: number) => void;
  /** Lets the pager scroll this page imperatively; returns the unregister function. */
  registerScroller: (scroll: (offsetY: number) => void) => () => void;
};

/** Outside a pager a page is simply on screen: it owns its header and opens at the top. */
export const TabPageContext = createContext<TabPageContextValue>({
  owner: true,
  header: undefined,
  headerShown: true,
  inheritOffset: () => 0,
  onScrollOffset: () => undefined,
  registerScroller: () => () => undefined,
});

/** The calling page's pager state — see {@link TabPage}. */
export function useTabPage(): TabPage {
  const { owner, inheritOffset, onScrollOffset, registerScroller } = use(TabPageContext);
  // The inherited offset only seeds the list at mount; later scrolling never re-reads it.
  const [initialScrollOffset] = useState(inheritOffset);
  return { owner, initialScrollOffset, onScrollOffset, registerScroller };
}
