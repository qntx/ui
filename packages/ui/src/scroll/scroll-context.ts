import { createContext, use, useEffect, useEffectEvent } from "react";

import type { ScrollViewProps } from "../primitives/scroll-view.types";

export const ScrollInsetContext = createContext(0);

type ScrollDefaults = Pick<
  ScrollViewProps,
  | "scrollOffset"
  | "contentPaddingTop"
  | "progressViewOffset"
  | "contentInsetAdjustmentBehavior"
  | "onScrollBeginDrag"
  | "onScrollEndDrag"
  | "onMomentumScrollBegin"
  | "onMomentumScrollEnd"
>;

/** Native defaults for outer vertical scrollers. Explicit props win individually. */
export const ScrollDefaultsContext = createContext<ScrollDefaults | undefined>(undefined);

export function useScrollDefaults(
  props: ScrollDefaults & { horizontal?: boolean | undefined },
): ScrollDefaults {
  const defaults = props.horizontal === true ? undefined : use(ScrollDefaultsContext);
  return {
    scrollOffset: props.scrollOffset ?? defaults?.scrollOffset,
    contentPaddingTop: props.contentPaddingTop ?? defaults?.contentPaddingTop,
    progressViewOffset: props.progressViewOffset ?? defaults?.progressViewOffset,
    contentInsetAdjustmentBehavior:
      props.contentInsetAdjustmentBehavior ?? defaults?.contentInsetAdjustmentBehavior,
    onScrollBeginDrag: props.onScrollBeginDrag ?? defaults?.onScrollBeginDrag,
    onScrollEndDrag: props.onScrollEndDrag ?? defaults?.onScrollEndDrag,
    onMomentumScrollBegin: props.onMomentumScrollBegin ?? defaults?.onMomentumScrollBegin,
    onMomentumScrollEnd: props.onMomentumScrollEnd ?? defaults?.onMomentumScrollEnd,
  };
}

/** Registers a live viewport's jump action and returns its release function. */
export const ScrollRegistrationContext = createContext<
  ((jump: () => void) => () => void) | undefined
>(undefined);

/** Register a jump with the nearest owner while this scroller is active. */
export function useRegisterScrollToTop(scrollToTop: (() => void) | undefined): void {
  const register = scrollToTop === undefined ? undefined : use(ScrollRegistrationContext);
  const jump = useEffectEvent(() => scrollToTop?.());
  useEffect(() => register?.(jump), [register]);
}
