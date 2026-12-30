import { useViewability } from "@legendapp/list/react-native";
import type { LegendListRef } from "@legendapp/list/react-native";
import { AnimatedLegendList } from "@legendapp/list/reanimated";
import { use, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import type { ReactElement, ReactNode } from "react";
import { Platform, RefreshControl, ScrollView, View } from "react-native";
import type { ScrollViewProps, ViewInstance, ViewStyle } from "react-native";
import { useAnimatedRef, useScrollOffset } from "react-native-reanimated";
import type { AnimatedRef } from "react-native-reanimated";
import { ScrollViewMarker } from "react-native-screens/experimental";
import { useResolveClassNames } from "uniwind";

import type { SharedValue } from "../host.types";
import { ItemVisibilityContext } from "../media/item-visibility";
import type { ItemVisibility } from "../media/item-visibility";
import { GrowInPlaceContext, useGrowInPlaceHold } from "../scroll/grow-in-place";
import type { GrowInPlace } from "../scroll/grow-in-place";
import {
  ScrollInsetContext,
  useRegisterScrollToTop,
  useScrollDefaults,
} from "../scroll/scroll-context";
import { createScrollDragEnd, ScrollDragContext } from "../scroll/scroll-drag";
import { ScrollReset } from "../scroll/scroll-reset";
import type { ListProps, ListRenderItemInfo, ListScrollEndDragEvent } from "./list.types";
import { SheetScrollableContext } from "./sheet-scrollable";

// Pairs with `useViewability` inside `VisibilityItem`; the callback key is derived from this id.
const VIEWABILITY_CONFIG_ID = "item-visibility";

// Reanimated binds the destination once per mount. Replace only this listener, never the
// plain ScrollView that owns the visible anchor and Android pull-to-refresh.
function OffsetTracker({
  viewport,
  offset,
}: {
  viewport: AnimatedRef<ScrollView>;
  offset: SharedValue<number>;
}): ReactNode {
  useScrollOffset(viewport, offset);
  return null;
}

function ListScrollView(props: ScrollViewProps): ReactElement<ScrollViewProps> {
  // Android scrolls a child into view when it takes input focus — a focusable row mounting
  // below the fold would drag a freshly opened list off its intended offset.
  return <ScrollView {...props} scrollsChildToFocus={false} />;
}

function VisibilityItem<ItemT>({
  info,
  renderItem,
  itemKey,
  setItemSize,
  growInPlace,
}: {
  info: ListRenderItemInfo<ItemT>;
  renderItem: (info: ListRenderItemInfo<ItemT>) => ReactNode;
  itemKey: string;
  /** Hands a measured row size to the list — LegendList's `setItemSize`. */
  setItemSize: (itemKey: string, size: { width: number; height: number }) => void;
  growInPlace: GrowInPlace;
}): ReactElement {
  const [visibility, setVisibility] = useState<ItemVisibility>({
    index: info.index,
    visible: false,
  });
  useViewability<ItemT>((token) => {
    setVisibility((previous) =>
      previous.visible === token.isViewable && previous.index === token.index
        ? previous
        : { index: token.index, visible: token.isViewable },
    );
  }, VIEWABILITY_CONFIG_ID);
  // A row that grows on its own (Show more, a reveal) re-renders below LegendList's container,
  // which then only learns the new size from the asynchronous onLayout — for a frame or more the
  // grown row overlaps the rows below. The growth bumps `grown` in the same commit, so this layout
  // effect measures the row synchronously and hands the size to the list before the frame paints.
  const frame = useRef<ViewInstance>(null);
  const [grown, setGrown] = useState(0);
  useLayoutEffect(() => {
    if (grown === 0) {
      return;
    }
    frame.current?.measure((_x, _y, width, height) => {
      setItemSize(itemKey, { width, height });
    });
  }, [grown, itemKey, setItemSize]);
  return (
    <GrowInPlaceContext
      value={(grow) => {
        growInPlace(() => {
          grow();
          setGrown((count) => count + 1);
        });
      }}
    >
      <View ref={frame} collapsable={false}>
        <ItemVisibilityContext value={visibility}>{renderItem(info)}</ItemVisibilityContext>
      </View>
    </GrowInPlaceContext>
  );
}

/** The native scroll view behind LegendList, which types it loosely. */
function isScrollView(
  view: unknown,
): view is { scrollTo: (options: { y: number; animated: boolean }) => void } {
  return typeof view === "object" && view !== null && "scrollTo" in view;
}

/**
 * Scrolls the native view behind `list`: LegendList's own scroll methods clamp to the content size
 * it computes, which knows nothing of `minContentHeight`. The native view clamps to the real
 * content, and its scroll events keep LegendList's state current.
 */
function scrollNative(list: LegendListRef | undefined, offset: number, animated: boolean): void {
  const scrollView: unknown = list?.getNativeScrollRef();
  if (isScrollView(scrollView)) {
    scrollView.scrollTo({ y: offset, animated });
  }
}

export function List<ItemT>({
  ref: handleRef,
  data,
  renderItem,
  extraData,
  keyExtractor,
  getItemType,
  estimatedItemSize,
  onEndReached,
  onScrollOffset,
  keyboardDismissMode,
  onViewableIndices,
  contentPaddingBottom,
  refreshTintColor,
  onContentHeight,
  onStartReached,
  maintainVisibleContentPosition,
  initialScrollIndex,
  stickToEnd,
  alignItemsAtEnd,
  initialScrollOffset,
  hideTopEdgeEffect,
  minContentHeight,
  snapOffsets,
  ListHeaderComponent,
  ListEmptyComponent,
  ListFooterComponent,
  onRefresh,
  refreshing,
  className,
  ...scrollProps
}: ListProps<ItemT>): ReactElement {
  const {
    scrollOffset: effectiveScrollOffset,
    contentPaddingTop: effectiveContentPaddingTop,
    progressViewOffset: effectiveProgressViewOffset,
    contentInsetAdjustmentBehavior: effectiveInsetBehavior,
    onScrollBeginDrag: effectiveOnScrollBeginDrag,
    onScrollEndDrag: effectiveOnScrollEndDrag,
    onMomentumScrollBegin: effectiveOnMomentumScrollBegin,
    onMomentumScrollEnd: effectiveOnMomentumScrollEnd,
  } = useScrollDefaults(scrollProps);
  const ref = useRef<LegendListRef>(null);
  const viewport = useAnimatedRef<ScrollView>();
  const [binding, setBinding] = useState({ offset: effectiveScrollOffset, key: 0 });
  if (binding.offset !== effectiveScrollOffset) {
    setBinding({ offset: effectiveScrollOffset, key: binding.key + 1 });
  }
  useLayoutEffect(() => {
    if (ref.current !== null) {
      effectiveScrollOffset?.set(ref.current.getState().scroll);
    }
  }, [effectiveScrollOffset]);
  // Inside a scrollable Sheet this list IS the sheet's scrollable — hand its handle to the ref
  // the sheet forwards to TrueSheet's `scrollableRef`.
  const sheetScrollable = use(SheetScrollableContext);
  useLayoutEffect(() => {
    if (sheetScrollable === undefined) {
      return undefined;
    }
    // oxlint-disable-next-line react/immutability -- the context carries the sheet's scrollableRef; publishing our handle into it is the contract
    sheetScrollable.current = ref.current;
    return () => {
      sheetScrollable.current = null;
    };
  }, [sheetScrollable]);
  const setItemSize = (itemKey: string, size: { width: number; height: number }): void => {
    ref.current?.setItemSize(itemKey, size);
  };
  const hold = useGrowInPlaceHold();
  // Notifies children whose touch stream ended on scroll interception when the drag actually
  // ends — held press feedback releases on real finger lift, not on the intercept.
  const [dragEnd] = useState(() => createScrollDragEnd());
  // The opening offset goes straight to the native scroll view once the list has mounted, not
  // through LegendList's `initialScrollOffset`: LegendList holds that offset back until the list
  // has data and clamps it to the size it computes from rows, header and footer — an empty or
  // short tab page opened at the top instead of the offset it inherited. The scroll event it emits
  // positions LegendList's render window. The mount attempt can still precede the native content
  // layout, so the first content-size report applies it once more — by then `minContentHeight` is
  // real and the native clamp accepts the offset.
  const [openingOffset] = useState(initialScrollOffset);
  const openingOffsetPending = useRef(openingOffset !== undefined && openingOffset > 0);
  useLayoutEffect(() => {
    if (openingOffset !== undefined && openingOffset > 0) {
      scrollNative(ref.current ?? undefined, openingOffset, false);
    }
  }, [openingOffset]);
  useImperativeHandle(handleRef, () => ({
    scrollToIndex: (index, options) => {
      openingOffsetPending.current = false;
      void ref.current?.scrollToIndex({
        index,
        viewPosition: options?.viewPosition ?? 0,
        viewOffset: options?.viewOffset ?? 0,
        animated: options?.animated ?? false,
      });
    },
    scrollToOffset: (offset, options) => {
      openingOffsetPending.current = false;
      scrollNative(ref.current ?? undefined, offset, options?.animated ?? false);
    },
  }));
  useRegisterScrollToTop(() => {
    openingOffsetPending.current = false;
    void ref.current?.scrollToOffset({ offset: 0, animated: true });
  });
  // ScrollViewMarker registers the list's scroll view with the enclosing native screen, which is
  // how iOS finds it for the scroll edge effects (and their `hideTopEdgeEffect` override) — the
  // first-descendant-chain heuristic never reaches a list sitting behind a screen header. iOS
  // only: the Android marker throws when it attaches before its scroll child is mounted.
  const style = useResolveClassNames(className ?? "");
  const markerStyle = Platform.OS === "ios" ? [fillStyle, style] : undefined;
  const listStyle: ViewStyle = Platform.OS === "ios" ? fillStyle : style;
  const bottomPadding = (contentPaddingBottom ?? 0) + use(ScrollInsetContext);
  // Legend adds positive combined top padding to the refresh offset. The iOS marker is
  // outside Legend, so only the style on the list itself contributes.
  const styleTop = listStyle.paddingTop ?? listStyle.paddingVertical ?? listStyle.padding ?? 0;
  const legendTop =
    typeof styleTop === "number" ? Math.max(0, styleTop + (effectiveContentPaddingTop ?? 0)) : 0;
  // Give Android's transparent refresh disc a raised surface and a muted arc.
  const mutedColor = useResolveClassNames("text-muted").color;
  const discColor = useResolveClassNames("bg-surface-raised").backgroundColor;
  const refreshControl =
    onRefresh === undefined ? undefined : (
      <RefreshControl
        onRefresh={onRefresh}
        refreshing={refreshing ?? false}
        {...(mutedColor === undefined ? {} : { colors: [mutedColor] })}
        {...((refreshTintColor ?? mutedColor) === undefined
          ? {}
          : { tintColor: refreshTintColor ?? mutedColor })}
        {...(discColor === undefined ? {} : { progressBackgroundColor: discColor })}
        progressViewOffset={
          effectiveProgressViewOffset === undefined ? 0 : effectiveProgressViewOffset - legendTop
        }
      />
    );
  const list = (
    <AnimatedLegendList
      ref={ref}
      refScrollView={viewport}
      data={data}
      renderItem={(info) => (
        <VisibilityItem
          info={info}
          renderItem={renderItem}
          itemKey={
            keyExtractor === undefined ? String(info.index) : keyExtractor(info.item, info.index)
          }
          setItemSize={setItemSize}
          growInPlace={hold.growInPlace}
        />
      )}
      {...(extraData === undefined ? {} : { extraData })}
      viewabilityConfig={{ id: VIEWABILITY_CONFIG_ID, itemVisiblePercentThreshold: 50 }}
      {...(onViewableIndices === undefined
        ? {}
        : {
            onViewableItemsChanged: (info: {
              viewableItems: ReadonlyArray<{ index: number | undefined }>;
            }) => {
              onViewableIndices(
                info.viewableItems
                  .flatMap((token) => (typeof token.index === "number" ? [token.index] : []))
                  .toSorted((a, b) => a - b),
              );
            },
          })}
      recycleItems={false}
      {...(keyboardDismissMode === undefined ? {} : { keyboardDismissMode })}
      showsVerticalScrollIndicator={false}
      {...(keyExtractor === undefined ? {} : { keyExtractor })}
      {...(getItemType === undefined ? {} : { getItemType })}
      {...(estimatedItemSize === undefined ? {} : { estimatedItemSize })}
      {...(onEndReached === undefined ? {} : { onEndReached })}
      {...(onStartReached === undefined ? {} : { onStartReached })}
      {...(onScrollOffset === undefined
        ? {}
        : {
            onScroll: (event: { nativeEvent: { contentOffset: { y: number } } }) => {
              onScrollOffset(event.nativeEvent.contentOffset.y);
            },
          })}
      onContentSizeChange={(_width: number, height: number) => {
        if (openingOffsetPending.current && openingOffset !== undefined) {
          openingOffsetPending.current = false;
          scrollNative(ref.current ?? undefined, openingOffset, false);
        }
        hold.settled();
        onContentHeight?.(height);
      }}
      {...(hold.suspended || maintainVisibleContentPosition === false
        ? { maintainVisibleContentPosition: false }
        : maintainVisibleContentPosition === true
          ? { maintainVisibleContentPosition: { data: true, size: true } }
          : {})}
      {...(initialScrollIndex === undefined ? {} : { initialScrollIndex })}
      {...(stickToEnd === true ? { initialScrollAtEnd: true, maintainScrollAtEnd: true } : {})}
      {...(alignItemsAtEnd === undefined ? {} : { alignItemsAtEnd })}
      {...(effectiveInsetBehavior === undefined
        ? {}
        : { contentInsetAdjustmentBehavior: effectiveInsetBehavior })}
      {...(ListHeaderComponent === undefined ? {} : { ListHeaderComponent })}
      {...(ListEmptyComponent === undefined ? {} : { ListEmptyComponent })}
      {...(ListFooterComponent === undefined ? {} : { ListFooterComponent })}
      {...(refreshControl === undefined ? {} : { refreshControl })}
      renderScrollComponent={ListScrollView}
      {...(snapOffsets === undefined ? {} : { snapToOffsets: [...snapOffsets], snapToEnd: false })}
      onScrollEndDrag={(event: ListScrollEndDragEvent) => {
        dragEnd.emit();
        effectiveOnScrollEndDrag?.(event);
      }}
      {...(effectiveOnScrollBeginDrag === undefined
        ? {}
        : { onScrollBeginDrag: effectiveOnScrollBeginDrag })}
      {...(effectiveOnMomentumScrollBegin === undefined
        ? {}
        : { onMomentumScrollBegin: effectiveOnMomentumScrollBegin })}
      {...(effectiveOnMomentumScrollEnd === undefined
        ? {}
        : { onMomentumScrollEnd: effectiveOnMomentumScrollEnd })}
      {...(effectiveContentPaddingTop === undefined &&
      bottomPadding <= 0 &&
      minContentHeight === undefined
        ? {}
        : {
            contentContainerStyle: {
              ...(effectiveContentPaddingTop === undefined
                ? {}
                : { paddingTop: effectiveContentPaddingTop }),
              ...(bottomPadding <= 0 ? {} : { paddingBottom: bottomPadding }),
              ...(minContentHeight === undefined ? {} : { minHeight: minContentHeight }),
            },
          })}
      style={listStyle}
    />
  );
  return (
    <ScrollReset>
      <ScrollDragContext value={dragEnd.subscribe}>
        <GrowInPlaceContext value={hold.growInPlace}>
          {Platform.OS === "ios" && sheetScrollable === undefined ? (
            <ScrollViewMarker
              style={markerStyle}
              {...(hideTopEdgeEffect === true ? { scrollEdgeEffects: { top: "hidden" } } : {})}
            >
              {list}
            </ScrollViewMarker>
          ) : (
            list
          )}
          {binding.offset === undefined ? null : (
            <OffsetTracker key={binding.key} viewport={viewport} offset={binding.offset} />
          )}
        </GrowInPlaceContext>
      </ScrollDragContext>
    </ScrollReset>
  );
}

const fillStyle = { flex: 1 } as const;
