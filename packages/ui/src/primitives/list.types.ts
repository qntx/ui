import type { ComponentType, ReactElement, ReactNode, Ref } from "react";
import type { SharedValue } from "react-native-reanimated";

/** The native drag-end event — only the vertical flick velocity is read (to skip snap-on-throw). */
export type ListScrollEndDragEvent = {
  nativeEvent: { velocity?: { x: number; y: number } | undefined };
};

export type ListRenderItemInfo<ItemT> = {
  item: ItemT;
  index: number;
};

export type ListComponent = ComponentType<Record<string, never>> | ReactElement | undefined;

/** Imperative scroll control, exposed through the `ref` prop. */
export type ListHandle = {
  /** Scrolls so the row at `index` lands at `viewPosition` (0 = viewport top) plus `viewOffset`. */
  scrollToIndex: (
    index: number,
    options?: {
      viewPosition?: number | undefined;
      viewOffset?: number | undefined;
      animated?: boolean | undefined;
    },
  ) => void;
  /** Scrolls the list content to `offset` px from its top. */
  scrollToOffset: (offset: number, options?: { animated?: boolean | undefined }) => void;
};

/** A captured scroll position: the first row intersecting the viewport top and its pixel offset. */
export type ListAnchor = {
  readonly key: string;
  /** The anchor row's top minus the viewport top, in px (negative when the row is cut off). */
  readonly offset: number;
};

/** Read/write slot for a {@link ListAnchor}, owned by whatever outlives the list (a route cache). */
export type ListAnchorStore = {
  get: () => ListAnchor | undefined;
  set: (anchor: ListAnchor) => void;
};

export type ListProps<ItemT> = {
  /** Native: how a drag dismisses the keyboard; the web list ignores it. */
  keyboardDismissMode?: "none" | "on-drag" | "interactive" | undefined;
  /** Indices of the rows now at least half visible, in ascending order, whenever that set changes. */
  onViewableIndices?: ((indices: ReadonlyArray<number>) => void) | undefined;
  /** Imperative scroll control — e.g. re-align the thread focus after expanding ancestors. */
  ref?: Ref<ListHandle> | undefined;
  data: ReadonlyArray<ItemT>;
  renderItem: (info: ListRenderItemInfo<ItemT>) => ReactNode;
  /**
   * Marker that forces rendered rows to re-render when it changes — needed when row content derives
   * from data outside `data` itself (e.g. the timeline's reposters map, which mutates while `ids`
   * keeps its identity).
   */
  extraData?: unknown;
  keyExtractor?: ((item: ItemT, index: number) => string) | undefined;
  getItemType?: ((item: ItemT, index: number) => string) | undefined;
  estimatedItemSize?: number | undefined;
  /**
   * Scroll position restore across route remounts. The web list records the first visible row (by
   * `keyExtractor`) plus its offset from the viewport top when scrolling settles and on unmount,
   * then re-aligns that row on the next mount. Web only — native stacks keep the screen mounted, so
   * no position is ever lost.
   */
  scrollAnchor?: ListAnchorStore | undefined;
  onEndReached?: (() => void) | undefined;
  /** Vertical scroll offset in px; with `windowScroll` this is the window's `scrollY`. */
  onScrollOffset?: ((offsetY: number) => void) | undefined;
  /**
   * UI-thread scroll offset written through LegendList's `sharedValues.scrollOffset` — native only.
   * Lets overlays (a collapsing header, a floating pill) track the scroll position without a
   * JS-thread round trip per frame. The web list scrolls the window and ignores this.
   */
  scrollOffset?: SharedValue<number> | undefined;
  /** Native only: a drag ended; the event's velocity tells a flick (momentum follows) from a rest. */
  onScrollEndDrag?: ((event: ListScrollEndDragEvent) => void) | undefined;
  /**
   * Native only: a drag or fling started — marks the offset changes that follow as user-driven so
   * an overlay header can tell them apart from compensation and programmatic scrolls.
   */
  onScrollBeginDrag?: (() => void) | undefined;
  onMomentumScrollBegin?: (() => void) | undefined;
  /** Native only: the momentum scroll settled — the point to snap an overlay header. */
  onMomentumScrollEnd?: (() => void) | undefined;
  /**
   * Padding added above the rows — room reserved for an overlaying header so list content scrolls
   * beneath it. Native only (the web list scrolls the window behind a sticky header instead).
   */
  contentPaddingTop?: number | undefined;
  /**
   * Padding added below the last row — scroll room that lets a pinned row reach the top. Padding is
   * not a DOM node, so rows streaming in above it cannot push it and register a layout shift; a
   * footer element in that spot would shift on every late insert.
   */
  contentPaddingBottom?: number | undefined;
  /** Native only: drops the pull-to-refresh indicator below an overlaying header. */
  progressViewOffset?: number | undefined;
  /**
   * Native only: overrides the refresh control's tint — e.g. transparent when an overlaying header
   * hides the system indicator and a custom one takes over.
   */
  refreshTintColor?: string | undefined;
  /** Total scrollable content size in px; only the native implementation reports it. */
  onContentHeight?: ((height: number) => void) | undefined;
  onStartReached?: (() => void) | undefined;
  maintainVisibleContentPosition?: boolean | undefined;
  /**
   * Index (or index + alignment) to scroll to on first render — e.g. the thread screen opens with
   * the focus note at the top of the viewport above its ancestors. Maps to LegendList's
   * `initialScrollIndex` on both platforms.
   */
  initialScrollIndex?:
    | number
    | { index: number; viewOffset?: number | undefined; viewPosition?: number | undefined }
    | undefined;
  /**
   * Opens at the last row and keeps following the end while the reader stays there, so a chat's
   * newest message stays in view. Non-animated; a reader scrolled up is left where they are.
   */
  stickToEnd?: boolean | undefined;
  /**
   * Anchor content to the list's end when it is shorter than the viewport — chat timelines bottom
   * their few rows instead of hanging them under the top.
   */
  alignItemsAtEnd?: boolean | undefined;
  /**
   * Native only: the scroll offset to open at — a tab page inheriting the header position of the
   * page it replaces. The web list scrolls the window, which keeps its position across pages.
   */
  initialScrollOffset?: number | undefined;
  /**
   * IOS 26 only: hides the automatic top scroll edge effect (the soft blur under the status bar)
   * for a page that draws its own header chrome over imagery — the profile banner.
   */
  hideTopEdgeEffect?: boolean | undefined;
  /**
   * Native only: the scroll content is at least this tall — a tab page's short or empty list can
   * still sit at the offset it inherits (its header pinned) instead of the scroll view clamping it
   * back. Applied to the content container, so it holds from the first layout.
   */
  minContentHeight?: number | undefined;
  /**
   * Native only: the scroll offsets a drag settles on — the list snaps between them and scrolls
   * freely past the last (the profile cover snaps between its top and its collapsed state).
   */
  snapOffsets?: ReadonlyArray<number> | undefined;
  /**
   * IOS only: how the list adjusts its inset under transparent system headers — set `"automatic"`
   * on screens shown under an iOS 26 Liquid Glass header.
   */
  contentInsetAdjustmentBehavior?: "automatic" | "always" | "never" | "scrollableAxes" | undefined;
  ListHeaderComponent?: ListComponent;
  ListEmptyComponent?: ListComponent;
  ListFooterComponent?: ListComponent;
  onRefresh?: (() => void) | undefined;
  refreshing?: boolean | undefined;
  windowScroll?: boolean | undefined;
  className?: string | undefined;
};
