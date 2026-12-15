import type { ComponentProps, ReactElement } from "react";
import { StyleSheet } from "react-native";
import type { StyleProp, ViewStyle } from "react-native";
import Animated from "react-native-reanimated";

import type { SquircleViewProps } from "./squircle-view.types";

const styles = StyleSheet.create({
  curve: { borderCurve: "continuous" },
});

type HostProps = SquircleViewProps &
  Omit<ComponentProps<typeof Animated.View>, keyof SquircleViewProps>;

/**
 * Continuous-curvature surface: `borderCurve` on an animated host, so callers can drive the radius
 * and any other layout style through `style`.
 */
function SquircleViewImpl({
  children,
  className,
  testID,
  style,
  ...rest
}: HostProps): ReactElement {
  return (
    <Animated.View
      className={className ?? ""}
      style={[styles.curve, style] as StyleProp<ViewStyle>}
      testID={testID}
      {...rest}
    >
      {children}
    </Animated.View>
  );
}

/**
 * Continuous-curvature surface: `borderCurve` on an animated host, so callers can drive the radius
 * and any other layout style through `style`.
 */
export function SquircleView(input: SquircleViewProps): ReactElement {
  return <SquircleViewImpl {...input} />;
}
