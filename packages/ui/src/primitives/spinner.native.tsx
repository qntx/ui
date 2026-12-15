import { createElement, useEffect } from "react";
import type { ReactElement } from "react";
import { View } from "react-native";
import type { ColorValue } from "react-native";
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { Circle, Path, Svg } from "react-native-svg";
import { useResolveClassNames } from "uniwind";

import { useSpinnerGlyph, useUiStrings } from "../provider/ui-hooks";
import type { SpinnerGlyphProps, SpinnerProps, SpinnerSize } from "./spinner.types";

const SIZES: Record<SpinnerSize, number> = {
  sm: 16,
  md: 24,
  lg: 32,
};

/**
 * The neutral arc: a quarter of a ring turning once every 0.8s over its 20% track. Under Reduce
 * Motion it holds still and breathes in opacity instead.
 */
function ArcSpinner({
  size,
  accessibilityLabel,
  colorClassName,
  className,
  testID,
}: SpinnerGlyphProps): ReactElement {
  const resolved = useResolveClassNames(colorClassName ?? "text-muted");
  const muted = useResolveClassNames("text-muted");
  const reduced = useReducedMotion();
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.set(
      reduced
        ? withRepeat(withTiming(1, { duration: 900, reduceMotion: ReduceMotion.Never }), -1, true)
        : withRepeat(
            withTiming(1, {
              duration: 800,
              easing: Easing.linear,
              reduceMotion: ReduceMotion.System,
            }),
            -1,
            false,
          ),
    );
  }, [reduced, progress]);

  const motion = useAnimatedStyle(() =>
    reduced
      ? { opacity: 0.4 + 0.6 * progress.get() }
      : { transform: [{ rotate: `${progress.get() * 360}deg` }] },
  );

  const stroke: ColorValue = resolved.color ?? muted.color ?? "transparent";
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      {...(className === undefined ? {} : { className })}
      {...(testID === undefined ? {} : { testID })}
      style={{ width: SIZES[size], height: SIZES[size] }}
    >
      <Animated.View style={[{ width: "100%", height: "100%" }, motion]}>
        <Svg width="100%" height="100%" viewBox="0 0 24 24">
          <Circle
            cx={12}
            cy={12}
            r={9}
            stroke={stroke}
            strokeWidth={2.5}
            strokeOpacity={0.2}
            fill="none"
          />
          <Path
            d="M12 3a9 9 0 0 1 9 9"
            stroke={stroke}
            strokeWidth={2.5}
            strokeLinecap="round"
            fill="none"
          />
        </Svg>
      </Animated.View>
    </View>
  );
}

export function Spinner({ size = "md", accessibilityLabel, ...rest }: SpinnerProps): ReactElement {
  const strings = useUiStrings();
  const Glyph = useSpinnerGlyph() ?? ArcSpinner;
  return createElement(Glyph, {
    size,
    accessibilityLabel: accessibilityLabel ?? strings.loading,
    ...rest,
  });
}
