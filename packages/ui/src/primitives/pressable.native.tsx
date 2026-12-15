import type { ComponentProps, ReactElement } from "react";
import { use, useEffect, useRef } from "react";
import { Pressable as RNPressable } from "react-native";
import type { AccessibilityState, GestureResponderEvent } from "react-native";
import { GestureDetector, useManualGesture } from "react-native-gesture-handler";
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { scheduleOnUI } from "react-native-worklets";
import { withUniwind } from "uniwind";

import { motion } from "@qntx/ui-tokens";

import { useReducedMotion } from "../hooks/use-reduced-motion";
import { useCn } from "../provider/ui-hooks";
import {
  PressAncestorsContext,
  pressEngaged,
  pressFinalize,
  pressTouchDown,
} from "./press-ownership";
import { SurfacePressContext } from "./pressable-surface-context";
import type { PressableProps } from "./pressable.types";
import { movedPastTapSlop } from "./tap-slop";

type HostProps = ComponentProps<typeof RNPressable>;

// The jest mock exposes createAnimatedComponent only on the default export.
// oxlint-disable-next-line import/no-named-as-default-member -- jest mock lacks the named export
const AnimatedPressable = Animated.createAnimatedComponent(RNPressable);
const UniAnimatedView = withUniwind(Animated.View);

const PRESS_RETENTION = {
  top: motion.press.retention,
  right: motion.press.retention,
  bottom: motion.press.retention,
  left: motion.press.retention,
} as const;

export function Pressable({
  children,
  className = "",
  ref,
  onPress,
  onLongPress,
  onPressIn,
  onPressOut,
  disabled,
  feedback,
  role = "button",
  selected,
  checked,
  expanded,
  accessible,
  accessibilityLabel,
  accessibilityHint,
  accessibilityDisabled,
  accessibilityActions,
  onAccessibilityAction,
  testID,
  hitSlop,
}: PressableProps): ReactElement {
  const cn = useCn();
  const surfacePress = use(SurfacePressContext);
  const ancestors = use(PressAncestorsContext);
  const reducedMotion = useReducedMotion();
  const pressed = useSharedValue(0);
  const fingerDown = useSharedValue(false);
  const inside = useSharedValue(false);
  const innerDown = useSharedValue(0);
  const claimed = useSharedValue(false);
  const provided = [...ancestors, innerDown];
  // A surface press that travels past the tap slop is the card's drag, not a tap on the target —
  // every surface target vets its release the same way (the overlay swallows the swipe that
  // scrolls the underlying list). Accessibility activations arrive with no press-in and stay taps.
  const pressDown = useRef<{ x: number; y: number } | undefined>(undefined);
  const accessibilityState: AccessibilityState = {
    disabled: (disabled ?? false) || (accessibilityDisabled ?? false),
    selected,
    checked,
    expanded,
  };
  const animatedFeedback = feedback === "control" || feedback === "row";
  const touchGesture = useManualGesture({
    onTouchesDown: () => {
      "worklet";
      pressTouchDown(disabled === true, fingerDown, inside, claimed, ancestors);
    },
    onTouchesUp: (event) => {
      "worklet";
      if (event.allTouches.length === 0) {
        pressFinalize(fingerDown, claimed, ancestors);
      }
    },
    onTouchesCancel: () => {
      "worklet";
      pressFinalize(fingerDown, claimed, ancestors);
    },
    onFinalize: () => {
      "worklet";
      pressFinalize(fingerDown, claimed, ancestors);
    },
  });
  useEffect(
    () => () => {
      scheduleOnUI(pressFinalize, fingerDown, claimed, ancestors);
    },
    [ancestors, claimed, fingerDown],
  );
  useAnimatedReaction(
    () => (animatedFeedback ? pressEngaged(fingerDown, inside, innerDown) : false),
    (on, prev) => {
      if (on !== prev) {
        pressed.set(withSpring(on ? 1 : 0, motion.spring.snappy));
      }
    },
  );
  const controlStyle = useAnimatedStyle(() => {
    if (feedback !== "control") {
      return {};
    }
    if (reducedMotion) {
      return {
        opacity: 1 + pressed.get() * (motion.press.reducedMotionOpacity - 1),
      };
    }
    return {
      transform: [{ scale: 1 + pressed.get() * (motion.press.scale.control - 1) }],
    };
  });
  const rowOverlayStyle = useAnimatedStyle(() => ({ opacity: pressed.get() }));

  const handlePressIn = (event: GestureResponderEvent): void => {
    if (feedback === "surface") {
      pressDown.current = {
        x: event.nativeEvent.pageX,
        y: event.nativeEvent.pageY,
      };
      surfacePress?.pressIn();
    }
    onPressIn?.(event);
    inside.set(true);
  };
  // RN fires onPressOut before onPress on every release, so the recorded down point survives
  // until onPress itself reads and clears it.
  const handlePressOut = (event: GestureResponderEvent): void => {
    if (feedback === "surface") {
      surfacePress?.pressOut();
    }
    onPressOut?.(event);
    inside.set(false);
  };

  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the shared host ref is a native view ref here
  const hostRef = ref as HostProps["ref"];
  const props: HostProps = {
    ref: hostRef,
    className: feedback === "row" ? cn(className, "overflow-hidden") : className,
    onPress:
      feedback === "surface" && onPress !== undefined
        ? (event: GestureResponderEvent) => {
            const down = pressDown.current;
            pressDown.current = undefined;
            if (
              down !== undefined &&
              movedPastTapSlop(down, event.nativeEvent.pageX, event.nativeEvent.pageY)
            ) {
              return;
            }
            onPress();
          }
        : onPress,
    onLongPress:
      onLongPress === undefined
        ? undefined
        : (event) => {
            onLongPress({ x: event.nativeEvent.pageX, y: event.nativeEvent.pageY });
          },
    disabled,
    accessible,
    accessibilityRole: role === "menuitemradio" ? "menuitem" : role,
    accessibilityState,
    accessibilityLabel,
    accessibilityHint,
    accessibilityActions,
    onAccessibilityAction:
      onAccessibilityAction === undefined
        ? undefined
        : (event: { nativeEvent: { actionName: string } }) => {
            onAccessibilityAction(event.nativeEvent.actionName);
          },
    testID,
    hitSlop,
    pressRetentionOffset: PRESS_RETENTION,
    onPressIn: handlePressIn,
    onPressOut: handlePressOut,
    ...(feedback === "surface" ? { unstable_pressDelay: 80 } : {}),
  };

  const pressable = animatedFeedback ? (
    <AnimatedPressable {...props} style={feedback === "control" ? controlStyle : undefined}>
      {feedback === "row" ? (
        <UniAnimatedView
          pointerEvents="none"
          className="bg-pressed absolute inset-0"
          style={rowOverlayStyle}
        />
      ) : undefined}
      {children}
    </AnimatedPressable>
  ) : (
    <RNPressable {...props}>{children}</RNPressable>
  );
  return (
    <GestureDetector gesture={touchGesture}>
      <PressAncestorsContext value={provided}>{pressable}</PressAncestorsContext>
    </GestureDetector>
  );
}
