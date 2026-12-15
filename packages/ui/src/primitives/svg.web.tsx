import type { ReactElement } from "react";

import { useCn } from "../provider/ui-hooks";
import type { PathProps, RectProps, SvgProps } from "./svg.types";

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
  const cn = useCn();
  return (
    <svg
      width={width}
      height={height}
      className={cn(className, colorClassName)}
      viewBox={viewBox}
      role={accessibilityLabel === undefined ? undefined : "img"}
      aria-label={accessibilityLabel}
      aria-hidden={accessibilityLabel === undefined ? true : undefined}
      data-value={dataValue}
      data-testid={testID}
    >
      {children}
    </svg>
  );
}

export function Rect({ x, y, width, height, rx, fill }: RectProps): ReactElement {
  return <rect x={x} y={y} width={width} height={height} rx={rx} fill={fill} />;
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
    <path
      d={d}
      fill={fill}
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeLinecap={strokeLinecap}
      strokeLinejoin={strokeLinejoin}
      fillRule={fillRule}
      opacity={opacity}
    />
  );
}
