import { createContext, useContext } from "react";

export type ScrollToTopController = {
  /** Registers a scroller's jump-to-top action. Returns an unregister function. */
  register: (scrollToTop: () => void) => () => void;
  /** Scrolls every registered scroller to its top. */
  scrollToTop: () => void;
};

export function createScrollToTopController(): ScrollToTopController {
  const scrollers = new Set<() => void>();
  return {
    register(scrollToTop) {
      scrollers.add(scrollToTop);
      return () => {
        scrollers.delete(scrollToTop);
      };
    },
    scrollToTop() {
      for (const scrollToTop of scrollers) {
        scrollToTop();
      }
    },
  };
}

export const ScrollToTopContext = createContext<ScrollToTopController | undefined>(undefined);

/** Returns the nearest scope's scroll-to-top trigger (a no-op outside any scope). */
export function useScrollToTop(): () => void {
  const controller = useContext(ScrollToTopContext);
  return () => controller?.scrollToTop();
}
