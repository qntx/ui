export type LineChartPoint = {
  /** Horizontal position, Unix ms; strictly increasing across the series. */
  readonly x: number;
  /** The value at `x`, already in display units. */
  readonly y: number;
};

export type LineChartProps = {
  readonly points: ReadonlyArray<LineChartPoint>;
  /** Sizes the chart area: the chart fills whatever box the class gives it. */
  readonly className?: string | undefined;
  /** Line and area color, resolved by the svg children as `currentColor`. */
  readonly colorClassName?: string | undefined;
  readonly accessibilityLabel?: string | undefined;
  readonly testID?: string | undefined;
};
