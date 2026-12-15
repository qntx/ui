import type { ReactElement } from "react";
import { useEffect } from "react";
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { withUniwind } from "uniwind";

import { useCn } from "../provider/ui-hooks";
import type { SkeletonProps } from "./skeleton.types";

const UniAnimatedView = withUniwind(Animated.View);

export function Skeleton({ className, testID }: SkeletonProps): ReactElement {
  const cn = useCn();
  const opacity = useSharedValue(1);
  useEffect(() => {
    opacity.set(
      withRepeat(withTiming(0.4, { duration: 600, reduceMotion: ReduceMotion.System }), -1, true),
    );
  }, [opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return (
    <UniAnimatedView
      accessibilityElementsHidden
      importantForAccessibility="no"
      className={cn("bg-surface rounded-md", className)}
      style={style}
      testID={testID}
    />
  );
}
