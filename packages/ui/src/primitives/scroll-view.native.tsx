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
  const padding =
    spacing.paddingBottom ??
    spacing.paddingBlockEnd ??
    spacing.paddingBlock ??
    spacing.paddingVertical ??
    spacing.padding ??
    0;
  const contentContainerStyle = {
    ...spacing,
    ...(effectiveContentPaddingTop === undefined ? {} : { paddingTop: effectiveContentPaddingTop }),
    ...(bottomInset > 0 && typeof padding === "number"
      ? { paddingBottom: padding + bottomInset }
      : {}),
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
      <ScrollReset>{children}</ScrollReset>
      {/* Only Yoga knows the size of percentage padding. Keep that edge intact. */}
      {bottomInset > 0 && typeof padding === "string" ? (
        <View style={{ height: bottomInset, flexShrink: 0 }} />
      ) : null}
    </ScrollDragContext>
  );
  const pan = horizontal === true ? use(GestureContext).pan : undefined;
  if (keyboardAware === true && horizontal !== true) {
    return (
      <UniKeyboardAwareScrollView
        ref={awareRef}
        className={className}
        bottomOffset={KEYBOARD_BOTTOM_OFFSET}
        contentInsetAdjustmentBehavior={effectiveInsetBehavior}
        {...(refreshControl === undefined ? {} : { refreshControl })}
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
  const scroller = (
    <Animated.ScrollView
      ref={ref}
      className={className}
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
  return pan === undefined ? (
    scroller
  ) : (
    <HorizontalScrollGesture pan={pan}>{scroller}</HorizontalScrollGesture>
  );
}
