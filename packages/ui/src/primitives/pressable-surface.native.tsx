import type { ReactElement } from "react";
import { useRef } from "react";
import { Platform, Pressable } from "react-native";
import type { GestureResponderEvent, ViewInstance } from "react-native";
import { GestureDetector, useManualGesture } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { motion } from "@qntx/ui-tokens";

import { useNavigation } from "../platform/navigation";
import { useScrollDragEnd } from "../scroll/scroll-drag";
import { SurfacePressContext } from "./pressable-surface-context";
import type { SurfacePress } from "./pressable-surface-context";
import type { PressableSurfaceProps } from "./pressable-surface.types";
import { movedPastTapSlop } from "./tap-slop";

/** The card menu's hold duration (spec 长按菜单: 350ms). */
const MENU_LONG_PRESS_MS = 350;

// The jest mock exposes createAnimatedComponent only on the default export.
// oxlint-disable-next-line import/no-named-as-default-member -- jest mock lacks the named export
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * The native card press target: inner pressables (actions, links) win over the surface. On iOS an
 * accessible parent would merge every nested view's text and testID into one node, so the surface
 * stays out of the accessibility tree — assistive tech reaches the note through the header's time
 * link, matching the web surface, which is not focusable either. Android's hierarchy exposes
 * descendants either way and the node carries the card's `resource-id`, so it stays accessible.
 *
 * The long press opens the card menu: it measures the surface so the host can lift a copy of the
 * card. A surface without `href` (the detail's focus card) stays inert on tap but carries the same
 * menu.
 */
export function PressableSurface({
  href,
  onLongPress,
  accessibilityActions,
  onAccessibilityAction,
  className,
  testID,
  children,
}: PressableSurfaceProps): ReactElement {
  const navigation = useNavigation();
  const reducedMotion = useReducedMotion();
  const hostRef = useRef<ViewInstance>(null);
  // The surface's untransformed size: while pressed, measureInWindow's rect carries the scale, so
  // the menu's bounds are rebuilt from the measured centre and this layout size.
  const layoutSize = useRef<{ width: number; height: number } | undefined>(undefined);
  const down = useRef<{ x: number; y: number; timestamp: number } | undefined>(undefined);
  const scale = useSharedValue(1);
  // True while the shrink is on screen — the manual touch gesture releases it on real finger
  // lift, never when the containing list starts scrolling.
  const pressEngaged = useSharedValue(false);
  // Epoch of the current engagement; a deferred release registered by an earlier press must not
  // fire against a later one.
  const releaseEpoch = useRef(0);
  // A scroll container intercepting the touch ends the surface's view of it (responder terminate
  // on both platforms, ACTION_CANCEL on Android) while the finger is still down: release waits
  // for the container's drag to end — the lift the surface can no longer observe. With no
  // container a cancellation is a real system cancel, so it releases now.
  const onScrollDragEnd = useScrollDragEnd();
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
  }));
  const releasePress = (): void => {
    pressEngaged.set(false);
    scale.set(withSpring(1, motion.spring.snappy));
  };
  const deferRelease = (): void => {
    const epoch = releaseEpoch.current;
    if (onScrollDragEnd === undefined) {
      releasePress();
      return;
    }
    onScrollDragEnd(() => {
      if (releaseEpoch.current === epoch) {
        releasePress();
      }
    });
  };
  const touchGesture = useManualGesture({
    onTouchesUp: (event) => {
      "worklet";
      if (event.allTouches.length > 0 || !pressEngaged.get()) {
        return;
      }
      pressEngaged.set(false);
      scale.set(withSpring(1, motion.spring.snappy));
    },
    onTouchesCancel: () => {
      "worklet";
      if (!pressEngaged.get()) {
        return;
      }
      scheduleOnRN(deferRelease);
    },
  });
  const surfacePress: SurfacePress = {
    pressIn: () => {
      if (href !== undefined && !reducedMotion) {
        pressEngaged.set(true);
        scale.set(withSpring(motion.press.scale.card, motion.spring.snappy));
      }
    },
    // Release is driven by the manual touch gesture or drag-end, not press-out: RN fires
    // pressOut on responder terminate (scroll steal) while the finger is still down.
    pressOut: () => undefined,
  };
  const onPressIn = (event: GestureResponderEvent): void => {
    releaseEpoch.current += 1;
    down.current = {
      x: event.nativeEvent.pageX,
      y: event.nativeEvent.pageY,
      timestamp: event.nativeEvent.timestamp,
    };
    surfacePress.pressIn();
  };
  const onPressOut = (): void => {
    if (pressEngaged.get()) {
      deferRelease();
    }
    surfacePress.pressOut();
  };
  const onPress = (event: GestureResponderEvent): void => {
    const start = down.current;
    down.current = undefined;
    // Accessibility clicks (TalkBack ACTION_CLICK) reach onPress with no preceding press-in;
    // with no recorded touch there is nothing to veto, so the activation is a tap.
    if (
      start !== undefined &&
      movedPastTapSlop(start, event.nativeEvent.pageX, event.nativeEvent.pageY)
    ) {
      return;
    }
    pressEngaged.set(false);
    scale.set(1);
    if (href !== undefined) {
      navigation.push(href);
    }
  };
  const handleLongPress = (event: GestureResponderEvent): void => {
    const point = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY };
    // The copy anchors to the untransformed frame — restore the scale before measuring.
    pressEngaged.set(false);
    scale.set(1);
    hostRef.current?.measureInWindow((x, y, width, height) => {
      const size = layoutSize.current;
      onLongPress?.({
        ...point,
        bounds:
          size === undefined
            ? { x, y, width, height }
            : {
                x: x + width / 2 - size.width / 2,
                y: y + height / 2 - size.height / 2,
                width: size.width,
                height: size.height,
              },
      });
    });
  };
  return (
    <SurfacePressContext value={surfacePress}>
      <GestureDetector gesture={touchGesture}>
        <AnimatedPressable
          ref={hostRef}
          className={className ?? ""}
          style={animatedStyle}
          delayLongPress={MENU_LONG_PRESS_MS}
          {...(Platform.OS === "ios" ? { accessible: false } : {})}
          accessibilityRole="button"
          accessibilityState={{ disabled: false }}
          accessibilityActions={accessibilityActions?.map((action) => ({
            name: action.name,
            label: action.label,
          }))}
          onAccessibilityAction={
            onAccessibilityAction === undefined
              ? undefined
              : (event) => {
                  onAccessibilityAction(event.nativeEvent.actionName);
                }
          }
          testID={testID}
          onLayout={(event) => {
            layoutSize.current = event.nativeEvent.layout;
          }}
          onPressIn={onPressIn}
          onPressOut={onPressOut}
          onPress={onPress}
          onLongPress={onLongPress === undefined ? undefined : handleLongPress}
        >
          {children}
        </AnimatedPressable>
      </GestureDetector>
    </SurfacePressContext>
  );
}
