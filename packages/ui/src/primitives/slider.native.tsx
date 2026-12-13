import { Host, Slider as UiSlider } from "@expo/ui/swift-ui";
import {
  accessibilityLabel as accessibilityLabelModifier,
  disabled as disabledModifier,
} from "@expo/ui/swift-ui/modifiers";
import { use, useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
import { I18nManager, Platform, View as RNView } from "react-native";
import type { AccessibilityActionInfo, LayoutChangeEvent } from "react-native";
import type {
  NativeGesture as HandlerNativeGesture,
  PanGesture as HandlerPanGesture,
} from "react-native-gesture-handler";
import {
  GestureDetector,
  useExclusiveGestures,
  usePanGesture,
  useTapGesture,
} from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useResolveClassNames } from "uniwind";

import { PagerGestureContext } from "../gestures/pager-gesture-context";
import { ShellGestureContext } from "../gestures/shell-gesture-context";
import { accessibilityStep, positionFromValue, snapToStep, valueFromPosition } from "./slider-math";
import type { SliderProps } from "./slider.types";

const ACTIONS: ReadonlyArray<AccessibilityActionInfo> = [
  { name: "increment" },
  { name: "decrement" },
];

const TOUCH_HEIGHT = 48;
const TRACK_HEIGHT = 4;
const THUMB_SIZE = 20;
const THUMB_PRESS_SCALE = 1.2;
const THUMB_GROW = { duration: 120 };

// The scrubber is a 2pt hairline while idle; a drag grows it into a 12pt rounded bar and pins a
// tick at the drag's start position — X's scrub affordance, no floating thumb.
const SCRUBBER_TRACK_REST = 2;
const SCRUBBER_TRACK_ACTIVE = 12;
const SCRUBBER_TICK_WIDTH = 4;
const SCRUBBER_GROW = { duration: 150 };

/**
 * The system slider on iOS. The RN wrapper reports its width through `onLayout` and the `Host` only
 * mounts once a non-zero size is known: a SwiftUI host re-attached by LegendList can keep a
 * transient zero-size proposal and lose its tap area. `seedColor` propagates our primary color as
 * the tint through the SwiftUI environment. The wrapper claims the JS responder on touch start:
 * inside a pressable note card the ancestor `Pressable` would otherwise become responder, fire
 * `onPress` on release (navigating away) and cancel the touches delivered to the hosted slider.
 * Ancestor scroll views still get their gesture recognizers, so vertical scrolling is unaffected.
 */
function IosSlider({
  value,
  onValueChange,
  onValueCommit,
  min,
  max,
  step = 1,
  label,
  disabled,
  testID,
}: SliderProps): ReactElement {
  const tint = useResolveClassNames("bg-primary").backgroundColor;
  const [width, setWidth] = useState(0);
  // Latest dragged value, carried to `onEditingChanged(false)` which arrives without one.
  const dragged = useRef(value);
  const onLayout = (event: LayoutChangeEvent): void => {
    setWidth(event.nativeEvent.layout.width);
  };
  return (
    <RNView
      style={{ height: TOUCH_HEIGHT, justifyContent: "center" }}
      onLayout={onLayout}
      onStartShouldSetResponder={() => true}
      testID={testID}
    >
      {width > 0 ? (
        <Host
          style={{ width, height: TOUCH_HEIGHT }}
          {...(tint === undefined ? {} : { seedColor: tint })}
        >
          <UiSlider
            value={value}
            min={min}
            max={max}
            step={step}
            modifiers={[
              accessibilityLabelModifier(label),
              ...(disabled === true ? [disabledModifier(true)] : []),
            ]}
            onValueChange={(next) => {
              dragged.current = next;
              onValueChange(next);
            }}
            onEditingChanged={(editing) => {
              if (!editing) {
                onValueCommit?.(dragged.current);
              }
            }}
          />
        </Host>
      ) : undefined}
    </RNView>
  );
}

type CustomSliderProps = SliderProps & { chrome: "default" | "scrubber" };

/**
 * Our own slider geometry on a worklet-driven pan/tap pair: a 48dp touch row, 4dp track and a 20dp
 * thumb that grows to 24dp while pressed. The scrubber chrome (the fullscreen video progress bar)
 * runs the same gestures on both platforms: a hairline flush with the bottom of the touch row that
 * thickens and grows a small thumb only while pressed or dragged. Pan + Tap move on the UI thread;
 * `onValueChange` crosses to JS only when the snapped value changes, `onValueCommit` once on
 * release.
 */
function CustomSlider({
  value,
  onValueChange,
  onValueCommit,
  min,
  max,
  step,
  label,
  disabled,
  testID,
  chrome,
  tone = "scrim",
  onScrubStart,
  onScrubEnd,
}: CustomSliderProps): ReactElement {
  const scrubber = chrome === "scrubber";
  const ink = scrubber && tone === "ink";
  const primary = useResolveClassNames(scrubber ? (ink ? "bg-ink" : "bg-on-scrim") : "bg-primary");
  const line = useResolveClassNames(
    scrubber ? (ink ? "bg-line-strong" : "bg-on-scrim/30") : "bg-line-strong",
  );
  const rtl = I18nManager.isRTL;
  const snap = step ?? 1;
  const [width, setWidth] = useState(0);
  const trackWidth = useSharedValue(0);
  // Thumb-center x in LTR px (mirrored under RTL by positionFromValue).
  const position = useSharedValue(0);
  const pressed = useSharedValue(false);
  const dragging = useSharedValue(false);
  // The position under the finger when the drag began — the scrubber's start tick.
  const dragStart = useSharedValue(0);
  // Last snapped value emitted to JS — drag updates crossing the same step don't re-emit.
  const emitted = useSharedValue(value);

  // The controlled value owns the thumb while no gesture is active; mid-drag the worklet does.
  useEffect(() => {
    trackWidth.set(width);
    if (!dragging.get()) {
      position.set(positionFromValue(value, min, max, width, rtl));
      emitted.set(value);
    }
  }, [width, value, min, max, rtl, trackWidth, position, emitted, dragging]);

  const commitValue = (next: number): void => {
    onValueCommit?.(next);
  };

  // Moves the thumb to the snapped value under x and emits it to JS once per step change.
  function seek(x: number): number {
    "worklet";
    const next = valueFromPosition(x, trackWidth.get(), min, max, snap, rtl);
    position.set(positionFromValue(next, min, max, trackWidth.get(), rtl));
    if (next !== emitted.get()) {
      emitted.set(next);
      scheduleOnRN(onValueChange, next);
    }
    return next;
  }

  // A scrub is a deliberate horizontal drag — the shell pan must not peel a drawer out under it,
  // and inside the video stream the pager's scroll must not page while the scrubber is dragged.
  const shellPan = use(ShellGestureContext);
  const pagerGesture = use(PagerGestureContext);
  const blockers = [shellPan, pagerGesture].filter(
    (gesture): gesture is NonNullable<typeof gesture> => gesture !== undefined,
  );
  // `activeOffsetX` claims only a deliberate horizontal pull and `failOffsetY` yields to vertical
  // list scrolling; a stationary touch never activates the pan and falls through to the tap.
  const pan = usePanGesture({
    enabled: disabled !== true,
    activeOffsetX: [-4, 4],
    failOffsetY: [-12, 12],
    block:
      blockers.length > 0
        ? // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- both contexts only carry gesture-handler objects on native
          (blockers as Array<HandlerNativeGesture | HandlerPanGesture>)
        : undefined,
    onBegin: () => {
      "worklet";
      pressed.set(true);
      dragging.set(true);
      dragStart.set(position.get());
      if (onScrubStart !== undefined) {
        scheduleOnRN(onScrubStart);
      }
    },
    onUpdate: (event) => {
      "worklet";
      seek(event.x);
    },
    onDeactivate: (event) => {
      "worklet";
      const next = seek(event.x);
      scheduleOnRN(commitValue, next);
    },
    onFinalize: () => {
      "worklet";
      pressed.set(false);
      dragging.set(false);
      if (onScrubEnd !== undefined) {
        scheduleOnRN(onScrubEnd);
      }
    },
  });

  const tap = useTapGesture({
    enabled: disabled !== true,
    onDeactivate: (event) => {
      "worklet";
      const next = seek(event.x);
      scheduleOnRN(commitValue, next);
    },
  });

  const gesture = useExclusiveGestures(pan, tap);

  const fillStyle = useAnimatedStyle(() => ({
    left: rtl ? position.get() : 0,
    width: rtl ? trackWidth.get() - position.get() : position.get(),
  }));
  const trackStyle = useAnimatedStyle(() => ({
    height: scrubber
      ? withTiming(pressed.get() ? SCRUBBER_TRACK_ACTIVE : SCRUBBER_TRACK_REST, SCRUBBER_GROW)
      : TRACK_HEIGHT,
  }));
  // The start tick marks where the drag began inside the grown bar — drag-left seeks earlier,
  // drag-right later.
  const tickStyle = useAnimatedStyle(() => ({
    opacity: withTiming(pressed.get() ? 1 : 0, SCRUBBER_GROW),
    transform: [{ translateX: dragStart.get() - SCRUBBER_TICK_WIDTH / 2 }],
  }));
  const thumbStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: position.get() - THUMB_SIZE / 2 },
      { scale: withTiming(pressed.get() ? THUMB_PRESS_SCALE : 1, THUMB_GROW) },
    ],
  }));

  const tick = useResolveClassNames(ink ? "bg-ink/50" : "bg-on-scrim/50");
  const a11yStep = accessibilityStep(min, max, step);
  const changeBy = (direction: 1 | -1): void => {
    const next = snapToStep(value + direction * a11yStep, min, max, a11yStep);
    onValueChange(next);
    onValueCommit?.(next);
  };

  const thumbSize = THUMB_SIZE;
  return (
    <GestureDetector gesture={gesture}>
      <RNView
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min, max, now: value }}
        accessibilityActions={ACTIONS}
        onAccessibilityAction={(event) => {
          if (disabled === true) {
            return;
          }
          if (event.nativeEvent.actionName === "increment") {
            changeBy(1);
          } else if (event.nativeEvent.actionName === "decrement") {
            changeBy(-1);
          }
        }}
        accessibilityState={{ disabled: disabled === true }}
        style={{
          height: TOUCH_HEIGHT,
          // The scrubber's line sits flush with the bottom edge of the touch row; the rest of
          // the 48pt is hit area above it.
          justifyContent: scrubber ? "flex-end" : "center",
          opacity: disabled === true ? 0.5 : 1,
        }}
        onLayout={(event) => {
          setWidth(event.nativeEvent.layout.width);
        }}
        testID={testID}
      >
        {/* Children opt out of touch so x is always measured relative to the container. */}
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: "relative",
              borderRadius: scrubber ? SCRUBBER_TRACK_ACTIVE / 2 : TRACK_HEIGHT / 2,
              backgroundColor: line.backgroundColor,
            },
            trackStyle,
          ]}
        >
          <Animated.View
            style={[
              {
                position: "absolute",
                top: 0,
                bottom: 0,
                borderRadius: scrubber ? SCRUBBER_TRACK_ACTIVE / 2 : TRACK_HEIGHT / 2,
                backgroundColor: primary.backgroundColor,
              },
              fillStyle,
            ]}
          />
          {scrubber ? (
            <Animated.View
              style={[
                {
                  position: "absolute",
                  top: 0,
                  bottom: 0,
                  left: 0,
                  width: SCRUBBER_TICK_WIDTH,
                  borderRadius: SCRUBBER_TICK_WIDTH / 2,
                  backgroundColor: tick.backgroundColor,
                },
                tickStyle,
              ]}
            />
          ) : undefined}
        </Animated.View>
        {scrubber ? undefined : (
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: "absolute",
                left: 0,
                top: (TOUCH_HEIGHT - THUMB_SIZE) / 2,
                width: thumbSize,
                height: thumbSize,
                borderRadius: thumbSize / 2,
                backgroundColor: primary.backgroundColor,
              },
              thumbStyle,
            ]}
          />
        )}
      </RNView>
    </GestureDetector>
  );
}

/**
 * The system slider on iOS and a web-styled control of our own on Android — Material's slider
 * clashes with the app's surfaces (ADR-029). `variant="scrubber"` bypasses the platform choice
 * entirely: fullscreen media chrome is always the custom control.
 */
export function Slider(props: SliderProps): ReactElement {
  if (props.variant === "scrubber") {
    return <CustomSlider {...props} chrome="scrubber" />;
  }
  return Platform.OS === "ios" ? (
    <IosSlider {...props} />
  ) : (
    <CustomSlider {...props} chrome="default" />
  );
}
