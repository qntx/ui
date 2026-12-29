import { use, useLayoutEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
import { RefreshControl } from "react-native";
import type { ScrollViewInstance } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import type { KeyboardAwareScrollViewRef } from "react-native-keyboard-controller";
import Animated, { useAnimatedScrollHandler } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useResolveClassNames, withUniwind } from "uniwind";

import { TopBarScrollContext } from "../components/top-bar-scroll";
import { ScrollInsetContext } from "../scroll/scroll-context";
import { createScrollDragEnd, ScrollDragContext } from "../scroll/scroll-drag";
import { useRegisterScrollToTop } from "../scroll/scroll-to-top";
import type { ScrollViewProps } from "./scroll-view.types";
import { SheetScrollableContext } from "./sheet-scrollable";

const UniKeyboardAwareScrollView = withUniwind(KeyboardAwareScrollView);

/** Gap kept between the focused field's controls and the keyboard: a 44pt button plus spacing. */
const KEYBOARD_BOTTOM_OFFSET = 112;

export function ScrollView({
  children,
  className = "",
  contentClassName = "",
  horizontal,
  keyboardAware,
  keyboardShouldPersistTaps,
  keyboardDismissMode,
  contentInsetAdjustmentBehavior,
  showsHorizontalScrollIndicator,
  initialScrollX,
  onScrollX,
  scrollOffset,
  contentPaddingTop,
  progressViewOffset,
  onScrollBeginDrag,
  onMomentumScrollBegin,
  onScrollEndDrag,
  onMomentumScrollEnd,
  onRefresh,
  refreshing,
  testID,
}: ScrollViewProps): ReactElement {
  const parentTopBar = use(TopBarScrollContext);
  const topBar = horizontal === true ? undefined : parentTopBar;
  const effectiveScrollOffset = scrollOffset ?? topBar?.scrollOffset;
  const effectiveContentPaddingTop =
    horizontal === true ? contentPaddingTop : (contentPaddingTop ?? topBar?.contentPaddingTop);
  const effectiveInsetBehavior =
    contentInsetAdjustmentBehavior ?? (topBar === undefined ? undefined : "never");
  const effectiveProgressViewOffset = progressViewOffset ?? topBar?.progressViewOffset;
  const effectiveOnScrollBeginDrag = onScrollBeginDrag ?? topBar?.onScrollBeginDrag;
  const effectiveOnMomentumScrollBegin = onMomentumScrollBegin ?? topBar?.onMomentumScrollBegin;
  const effectiveOnScrollEndDrag = onScrollEndDrag ?? topBar?.onScrollEndDrag;
  const effectiveOnMomentumScrollEnd = onMomentumScrollEnd ?? topBar?.onMomentumScrollEnd;
  const ref = useRef<ScrollViewInstance>(null);
  const awareRef = useRef<KeyboardAwareScrollViewRef>(null);
  // Inside a scrollable Sheet this scroller IS the sheet's scrollable, as a `List` is. A
  // keyboard-aware scroller keeps its own ref and is not published.
  const sheetScrollable = use(SheetScrollableContext);
  useLayoutEffect(() => {
    if (sheetScrollable === undefined || keyboardAware === true) {
      return undefined;
    }
    // oxlint-disable-next-line react/immutability -- the context carries the sheet's scrollableRef; publishing our handle into it is the contract
    sheetScrollable.current = ref.current;
    return () => {
      sheetScrollable.current = null;
    };
  }, [sheetScrollable, keyboardAware]);
  useRegisterScrollToTop(() => {
    (keyboardAware === true ? awareRef : ref).current?.scrollTo({ y: 0, animated: true });
  });
  // Notifies children whose touch stream ended on scroll interception when the drag actually
  // ends — held press feedback releases on real finger lift, not on the intercept.
  const [dragEnd] = useState(() => createScrollDragEnd());
  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      if (horizontal === true) {
        return;
      }
      effectiveScrollOffset?.set(event.contentOffset.y);
    },
    onBeginDrag: () => {
      if (effectiveOnScrollBeginDrag !== undefined) {
        scheduleOnRN(effectiveOnScrollBeginDrag);
      }
    },
    onEndDrag: (event) => {
      scheduleOnRN(dragEnd.emit);
      if (effectiveOnScrollEndDrag !== undefined) {
        scheduleOnRN(effectiveOnScrollEndDrag, { nativeEvent: { velocity: event.velocity } });
      }
      // Horizontal rows only report where the gesture settled — a JS hop per frame buys nothing.
      if (horizontal === true && onScrollX !== undefined) {
        scheduleOnRN(onScrollX, event.contentOffset.x);
      }
    },
    onMomentumBegin: () => {
      if (effectiveOnMomentumScrollBegin !== undefined) {
        scheduleOnRN(effectiveOnMomentumScrollBegin);
      }
    },
    onMomentumEnd: (event) => {
      if (effectiveOnMomentumScrollEnd !== undefined) {
        scheduleOnRN(effectiveOnMomentumScrollEnd);
      }
      if (horizontal === true && onScrollX !== undefined) {
        scheduleOnRN(onScrollX, event.contentOffset.x);
      }
    },
  });
  const bottomInset = horizontal === true ? 0 : use(ScrollInsetContext);
  const contentContainerStyle = {
    ...(effectiveContentPaddingTop === undefined ? {} : { paddingTop: effectiveContentPaddingTop }),
    ...(bottomInset > 0 ? { paddingBottom: bottomInset } : {}),
  };
  const hasContentContainerStyle = effectiveContentPaddingTop !== undefined || bottomInset > 0;
  // The same disc and arc colours `List` gives its refresh control (Android's default disc is
  // transparent). Unlike LegendList a plain ScrollView does not add the content padding to the
  // indicator offset, so the prop is the absolute resting offset here.
  const mutedColor = useResolveClassNames("text-muted").color;
  const discColor = useResolveClassNames("bg-surface-raised").backgroundColor;
  const refreshControl =
    onRefresh === undefined || horizontal === true ? undefined : (
      <RefreshControl
        onRefresh={onRefresh}
        refreshing={refreshing ?? false}
        {...(mutedColor === undefined ? {} : { colors: [mutedColor], tintColor: mutedColor })}
        {...(discColor === undefined ? {} : { progressBackgroundColor: discColor })}
        {...(effectiveProgressViewOffset === undefined
          ? {}
          : { progressViewOffset: effectiveProgressViewOffset })}
      />
    );
  const content = (
    <ScrollDragContext value={dragEnd.subscribe}>
      <ScrollInsetContext value={0}>
        <TopBarScrollContext value={undefined}>{children}</TopBarScrollContext>
      </ScrollInsetContext>
    </ScrollDragContext>
  );
  if (keyboardAware === true) {
    return (
      <UniKeyboardAwareScrollView
        ref={awareRef}
        className={className}
        contentContainerClassName={contentClassName}
        bottomOffset={KEYBOARD_BOTTOM_OFFSET}
        keyboardShouldPersistTaps={keyboardShouldPersistTaps}
        keyboardDismissMode={keyboardDismissMode}
        onScroll={onScroll}
        scrollEventThrottle={16}
        {...(hasContentContainerStyle ? { contentContainerStyle } : {})}
        testID={testID}
      >
        {content}
      </UniKeyboardAwareScrollView>
    );
  }
  return (
    <Animated.ScrollView
      ref={ref}
      className={className}
      contentContainerClassName={contentClassName}
      horizontal={horizontal}
      keyboardShouldPersistTaps={keyboardShouldPersistTaps}
      keyboardDismissMode={keyboardDismissMode}
      contentInsetAdjustmentBehavior={effectiveInsetBehavior}
      contentOffset={initialScrollX === undefined ? undefined : { x: initialScrollX, y: 0 }}
      showsHorizontalScrollIndicator={showsHorizontalScrollIndicator}
      onScroll={onScroll}
      scrollEventThrottle={16}
      // RN's ScrollView base style is flexGrow:1 — inside a measured list cell a horizontal
      // row grows to swallow the cell's leftover height, pushes its siblings past the cell
      // edge and paints them over the rows below. Pin the cross axis to content height.
      style={horizontal === true ? { flexGrow: 0 } : undefined}
      {...(hasContentContainerStyle ? { contentContainerStyle } : {})}
      {...(refreshControl === undefined ? {} : { refreshControl })}
      testID={testID}
    >
      {content}
    </Animated.ScrollView>
  );
}
