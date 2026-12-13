import type { ReactNode } from "react";
import type { SharedValue } from "react-native-reanimated";

import type { ListScrollEndDragEvent } from "./list.types";

export type ScrollViewProps = {
  children?: ReactNode;
  className?: string | undefined;
  contentClassName?: string | undefined;
  horizontal?: boolean | undefined;
  /** Native-only: hides the horizontal scrollbar — chip rows draw no indicator. */
  showsHorizontalScrollIndicator?: boolean | undefined;
  /**
   * Native-only: scrolls the focused input, and the control right under it, above the software
   * keyboard (react-native-keyboard-controller) — set it on forms with a submit button below the
   * field.
   */
  keyboardAware?: boolean | undefined;
  /** Native-only: whether taps reach children while the keyboard is open. */
  keyboardShouldPersistTaps?: "always" | "handled" | "never" | undefined;
  /** Native-only: dismisses the keyboard when a drag starts (the typing-mode results column). */
  keyboardDismissMode?: "none" | "on-drag" | "interactive" | undefined;
  /**
   * IOS only: how the scroller adjusts its inset under transparent system headers — set
   * `"automatic"` on screens shown under an iOS 26 Liquid Glass header.
   */
  contentInsetAdjustmentBehavior?: "automatic" | "always" | "never" | "scrollableAxes" | undefined;
  /**
   * Horizontal scrollers only: the offset to mount at — a strip remounted by its host (e.g. as a
   * keyed list header) keeps where the user left it.
   */
  initialScrollX?: number | undefined;
  /**
   * Horizontal scrollers only: reports the horizontal offset once the scroll settles (native
   * reports drag/momentum end; web reports live) — pair with `initialScrollX` so a remount restores
   * the position.
   */
  onScrollX?: ((x: number) => void) | undefined;
  /** Native only: UI-thread vertical offset for an overlaying top bar. */
  scrollOffset?: SharedValue<number> | undefined;
  /** Native only: top padding reserved for an overlaying top bar. */
  contentPaddingTop?: number | undefined;
  /**
   * Native-only: passed to the RefreshControl so the indicator clears an overlaying top bar —
   * matches how List wires it.
   */
  progressViewOffset?: number | undefined;
  onScrollBeginDrag?: (() => void) | undefined;
  onMomentumScrollBegin?: (() => void) | undefined;
  onScrollEndDrag?: ((event: ListScrollEndDragEvent) => void) | undefined;
  onMomentumScrollEnd?: (() => void) | undefined;
  /** Native-only: pull to refresh on a vertical scroller; web pages offer their own button. */
  onRefresh?: (() => void) | undefined;
  refreshing?: boolean | undefined;
  testID?: string | undefined;
};
