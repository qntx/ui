import { createContext, use, useEffect, useEffectEvent } from "react";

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

function noop(): void {
  // Intentional no-op for scopes without a controller.
}

/** Returns the nearest scope's scroll-to-top trigger (a no-op outside any scope). */
export function useScrollToTop(): () => void {
  return use(ScrollToTopContext)?.scrollToTop ?? noop;
}

/**
 * Registers a scroller's jump-to-top action with the nearest scope. Used by the scrollable
 * primitives; the callback is wrapped in an effect event so the registration effect depends only on
 * the scope's controller.
 */
export function useRegisterScrollToTop(scrollToTop: () => void): void {
  const controller = use(ScrollToTopContext);
  const onScrollToTop = useEffectEvent(scrollToTop);
  useEffect(() => controller?.register(onScrollToTop), [controller]);
}
