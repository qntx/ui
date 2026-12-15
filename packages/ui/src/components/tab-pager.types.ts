import type { ReactNode } from "react";

export type TabPagerProps<K extends string> = {
  /** The selected page. */
  value: K;
  /**
   * Each key's position along the tab row — it sets the slide direction. Keys sharing a slot
   * replace each other in place (a dropdown tab's choices).
   */
  slots: Readonly<Record<K, number>>;
  /**
   * The deepest scroll offset a newly shown page inherits from the page it replaces: the range in
   * which the shared header block still moves. Past it the header is pinned or gone, so the new
   * page opens right below it.
   */
  syncOffset: number;
  /**
   * The block every page lists above its rows through `TabPagerHeader` — it stays put while the
   * pages slide underneath.
   */
  header: ReactNode;
  renderPage: (key: K) => ReactNode;
  testID?: string | undefined;
};

/** What a page reads from its pager through `useTabPage`. */
export type TabPage = {
  /**
   * The page is settled on screen and owns the shared header — false while it is still sliding in,
   * when its header copy stays hidden behind the leaving page's.
   */
  owner: boolean;
  /** Where the page's list opens: the replaced page's offset, capped at the pager's `syncOffset`. */
  initialScrollOffset: number;
  /**
   * Feeds the owner's scroll offset to the pager, so the next page can inherit it. A page that
   * becomes the owner reports its current offset at once — it may not scroll before the next
   * switch.
   */
  onScrollOffset: (offsetY: number) => void;
  /**
   * Hands the pager a way to scroll this page, so a page parked from an earlier visit can be put at
   * the replaced page's offset before it slides back in. Returns the unregister function.
   */
  registerScroller: (scroll: (offsetY: number) => void) => () => void;
};
