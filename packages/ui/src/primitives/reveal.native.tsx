import { useEffect, useState } from "react";
import type { ReactElement } from "react";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { ENTRANCE_MOTION } from "./entrance-motion";
import type { RevealProps } from "./reveal.types";
import { REVEAL_EXIT_MS, SPRING_MOTION } from "./spring-motion";

const EASE_STANDARD = Easing.bezier(0.2, 0, 0, 1);
const EASE_IN = Easing.bezier(0.4, 0, 1, 1);

/**
 * Mounts its children while `shown` and for the exit that follows: they fade in and rise (on a
 * spring when asked) and, leaving, sink on an ease-in while fading before they unmount. Reduced
 * motion swaps them instantly.
 */
export function Reveal({
  shown,
  rise = 0,
  spring,
  delay = 0,
  duration = ENTRANCE_MOTION.durationMs,
  fade: fades = true,
  className,
  children,
  testID,
}: RevealProps): ReactElement | undefined {
  const animate = !useReducedMotion();
  const [mounted, setMounted] = useState(shown);
  // Always enters from hidden: a block mounted already shown still plays its entrance.
  const fade = useSharedValue(0);
  const travel = useSharedValue(0);
  if (shown && !mounted) {
    setMounted(true);
  }
  useEffect(() => {
    if (shown) {
      if (!animate) {
        fade.set(1);
        travel.set(1);
        return;
      }
      fade.set(withDelay(delay, withTiming(1, { duration, easing: EASE_STANDARD })));
      travel.set(
        withDelay(
          delay,
          spring === undefined
            ? withTiming(1, { duration: ENTRANCE_MOTION.durationMs, easing: EASE_STANDARD })
            : withSpring(1, SPRING_MOTION[spring]),
        ),
      );
      return;
    }
    if (!animate) {
      fade.set(0);
      travel.set(0);
      return;
    }
    travel.set(withTiming(0, { duration: REVEAL_EXIT_MS, easing: EASE_IN }));
    fade.set(
      withTiming(0, { duration: REVEAL_EXIT_MS, easing: EASE_STANDARD }, (finished) => {
        "worklet";
        if (finished === true) {
          scheduleOnRN(setMounted, false);
        }
      }),
    );
  }, [shown, animate, spring, delay, duration, fade, travel]);
  const style = useAnimatedStyle(() => ({
    // The fade still runs unseen when `fades` is off: its completion unmounts the block.
    opacity: fades ? Math.min(1, Math.max(0, fade.get())) : 1,
    transform: [{ translateY: (1 - travel.get()) * rise }],
  }));
  if (!mounted || (!shown && !animate)) {
    return undefined;
  }
  return (
    <Animated.View
      style={style}
      {...(className === undefined ? {} : { className })}
      {...(testID === undefined ? {} : { testID })}
    >
      {children}
    </Animated.View>
  );
}
