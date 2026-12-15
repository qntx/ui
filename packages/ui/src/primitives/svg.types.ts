import type { ReactNode } from "react";

export type SvgFillRule = "evenodd" | "nonzero";

export type SvgProps = {
  width?: number | string | undefined;
  className?: string | undefined;
  /** Sets the `color` prop that children resolve as `currentColor`. */
  colorClassName?: string | undefined;
  height?: number | string | undefined;
  viewBox?: string | undefined;
  accessibilityLabel?: string | undefined;
  /** Machine-readable value of encoded media such as a QR payload (web metadata only). */
  dataValue?: string | undefined;
  testID?: string | undefined;
  children?: ReactNode;
};

export type RectProps = {
  x?: number | string | undefined;
  y?: number | string | undefined;
  width?: number | string | undefined;
  height?: number | string | undefined;
  rx?: number | string | undefined;
  fill?: string | undefined;
};

export type PathProps = {
  d: string;
  fill?: string | undefined;
  stroke?: string | undefined;
  strokeWidth?: number | string | undefined;
  strokeLinecap?: "butt" | "round" | "square" | undefined;
  strokeLinejoin?: "miter" | "round" | "bevel" | undefined;
  fillRule?: SvgFillRule | undefined;
  opacity?: number | undefined;
};
