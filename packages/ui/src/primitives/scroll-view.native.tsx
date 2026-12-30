import { use, useLayoutEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
import { RefreshControl, View } from "react-native";
import type { ScrollViewInstance } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import type { KeyboardAwareScrollViewRef } from "react-native-keyboard-controller";
import Animated, { useAnimatedScrollHandler } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useResolveClassNames, withUniwind } from "uniwind";

import { HorizontalScrollGesture } from "../gestures/gesture-boundary";
import { GestureContext } from "../gestures/gesture-context";
import {
  ScrollInsetContext,
  useRegisterScrollToTop,
  useScrollDefaults,
} from "../scroll/scroll-context";
import { createScrollDragEnd, ScrollDragContext } from "../scroll/scroll-drag";
import { ScrollReset } from "../scroll/scroll-reset";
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
  showsHorizontalScrollIndicator,
  initialScrollX,
  onScrollX,
  onRefresh,
  refreshing,
  testID,
  ...scrollProps
}: ScrollViewProps): ReactElement {
  const {
    scrollOffset: effectiveScrollOffset,
    contentPaddingTop: effectiveContentPaddingTop,
    progressViewOffset: effectiveProgressViewOffset,
    contentInsetAdjustmentBehavior: effectiveInsetBehavior,
    onScrollBeginDrag: effectiveOnScrollBeginDrag,
    onScrollEndDrag: effectiveOnScrollEndDrag,
    onMomentumScrollBegin: effectiveOnMomentumScrollBegin,
    onMomentumScrollEnd: effectiveOnMomentumScrollEnd,
  } = useScrollDefaults({ ...scrollProps, horizontal });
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
  useRegisterScrollToTop(
    horizontal === true
      ? undefined
      : () => {
          (keyboardAware === true ? awareRef : ref).current?.scrollTo({ y: 0, animated: true });
        },
  );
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
  const resolved = useResolveClassNames(contentClassName);
  const spacing = contentClassName === "" ? {} : resolved;
  // Without host spacing the stable View is transparent to Yoga. Otherwise the container
  // reserves the edges outside caller gaps and lets growing content fill the remaining space.
  const reserveEdges =
    horizontal !== true && (bottomInset > 0 || effectiveContentPaddingTop !== undefined);
  const columnStyle = reserveEdges
    ? { ...spacing, ...(effectiveContentPaddingTop === undefined ? {} : { paddingTop: 0 }) }
    : { display: "contents" as const };
  const contentContainerStyle = {
    ...(reserveEdges ? { flexGrow: spacing.flexGrow } : spacing),
    ...(effectiveContentPaddingTop === undefined ? {} : { paddingTop: effectiveContentPaddingTop }),
    ...(bottomInset > 0 ? { paddingBottom: bottomInset } : {}),
  };
  const hasContentContainerStyle = Object.keys(contentContainerStyle).length > 0;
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
      <ScrollReset>
        <View style={columnStyle}>{children}</View>
      </ScrollReset>
    </ScrollDragContext>
  );
  const props = {
    className,
    horizontal,
    keyboardShouldPersistTaps,
    keyboardDismissMode,
    contentInsetAdjustmentBehavior: effectiveInsetBehavior,
    contentOffset: initialScrollX === undefined ? undefined : { x: initialScrollX, y: 0 },
    showsHorizontalScrollIndicator,
    onScroll,
    scrollEventThrottle: 16,
    // Pin a horizontal row to content height instead of growing to fill a measured list cell.
    style: horizontal === true ? { flexGrow: 0 } : undefined,
    ...(hasContentContainerStyle ? { contentContainerStyle } : {}),
    ...(refreshControl === undefined ? {} : { refreshControl }),
    testID,
    children: content,
  };
  const scroller =
    keyboardAware === true ? (
      <UniKeyboardAwareScrollView
        {...props}
        ref={awareRef}
        enabled={horizontal !== true}
        bottomOffset={KEYBOARD_BOTTOM_OFFSET}
      />
    ) : (
      <Animated.ScrollView {...props} ref={ref} />
    );
  // Mount the detector with the boundary, not when its pan or the axis changes.
  const boundary = use(GestureContext);
  return boundary === undefined ? (
    scroller
  ) : (
    <HorizontalScrollGesture pan={horizontal === true ? boundary.pan : undefined}>
      {scroller}
    </HorizontalScrollGesture>
  );
}
