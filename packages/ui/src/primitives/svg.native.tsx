import type { ReactElement } from "react";
import { Path as RNPath, Rect as RNRect, Svg as RNSvg } from "react-native-svg";
import { withUniwind } from "uniwind";

import type { PathProps, RectProps, SvgProps } from "./svg.types";

// className drives layout styles; colorClassName maps to the `color` prop that
// children resolve as `currentColor`.
const UniSvg = withUniwind(RNSvg, {
  color: { fromClassName: "colorClassName", styleProperty: "color" },
});

export function Svg({
  width,
  height,
  className,
  colorClassName,
  viewBox,
  accessibilityLabel,
  dataValue,
  testID,
  children,
}: SvgProps): ReactElement {
  return (
    <UniSvg
      accessible={accessibilityLabel !== undefined}
      accessibilityRole="image"
      {...(width === undefined ? {} : { width })}
      {...(height === undefined ? {} : { height })}
      {...(viewBox === undefined ? {} : { viewBox })}
      {...(className === undefined ? {} : { className })}
      {...(colorClassName === undefined ? {} : { colorClassName })}
      {...(accessibilityLabel === undefined ? {} : { accessibilityLabel })}
      {...(dataValue === undefined ? {} : { dataValue })}
      {...(testID === undefined ? {} : { testID })}
    >
      {children}
    </UniSvg>
  );
}

export function Rect({ x, y, width, height, rx, fill }: RectProps): ReactElement {
  return (
    <RNRect
      transform={[
        ...(x === undefined ? [] : [{ translateX: x }]),
        ...(y === undefined ? [] : [{ translateY: y }]),
      ]}
      {...(width === undefined ? {} : { width })}
      {...(height === undefined ? {} : { height })}
      {...(rx === undefined ? {} : { rx })}
      {...(fill === undefined ? {} : { fill })}
    />
  );
}

export function Path({
  d,
  fill,
  stroke,
  strokeWidth,
  strokeLinecap,
  strokeLinejoin,
  fillRule,
  opacity,
}: PathProps): ReactElement {
  return (
    <RNPath
      d={d}
      {...(fill === undefined ? {} : { fill })}
      {...(stroke === undefined ? {} : { stroke })}
      {...(strokeWidth === undefined ? {} : { strokeWidth })}
      {...(strokeLinecap === undefined ? {} : { strokeLinecap })}
      {...(strokeLinejoin === undefined ? {} : { strokeLinejoin })}
      {...(fillRule === undefined ? {} : { fillRule })}
      {...(opacity === undefined ? {} : { opacity })}
    />
  );
}
