import { useEffect } from "react";
import type { ReactElement } from "react";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";

import { ENTRANCE_MOTION } from "./entrance-motion";
import type { EntranceProps } from "./entrance.types";
import { View } from "./view";

const EASE_STANDARD = Easing.bezier(0.2, 0, 0, 1);

/** Fades and rises its children into place once, on mount; reduced motion renders them in place. */
export function Entrance({
  children,
  delay = 0,
  rise = ENTRANCE_MOTION.risePt,
  className,
}: EntranceProps): ReactElement {
  const animate = !useReducedMotion();
  const progress = useSharedValue(animate ? 0 : 1);
  useEffect(() => {
    if (animate) {
      progress.set(
        withDelay(
          delay,
          withTiming(1, { duration: ENTRANCE_MOTION.durationMs, easing: EASE_STANDARD }),
        ),
      );
    }
  }, [animate, delay, progress]);
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, progress.get()),
    transform: [{ translateY: (1 - progress.get()) * rise }],
  }));
  return (
    <Animated.View style={style}>
      <View className={className}>{children}</View>
    </Animated.View>
  );
}
