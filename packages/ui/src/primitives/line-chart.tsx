import { useState } from "react";
import type { ReactElement } from "react";

import type { LineChartProps } from "./line-chart.types";
import { Path, Svg } from "./svg";
import { View } from "./view";
import type { LayoutEvent } from "./view.types";

const STROKE_WIDTH = 2;
const AREA_OPACITY = 0.12;

const round = (value: number): number => Math.round(value * 100) / 100;

/**
 * One line-plus-area chart drawn on the cross-platform svg primitive. The chart measures its box
 * and maps the series onto exact device pixels, so the stroke never distorts: until the first
 * layout the box stays empty at the same size, which keeps the surrounding layout stable.
 */
export function LineChart({
  points,
  className,
  colorClassName,
  accessibilityLabel,
  testID,
}: LineChartProps): ReactElement {
  const [box, setBox] = useState<{ width: number; height: number } | undefined>(undefined);
  const onLayout = (event: LayoutEvent): void => {
    const { width, height } = event.nativeEvent.layout;
    if (width !== box?.width || height !== box?.height) {
      setBox({ width, height });
    }
  };
  let line = "";
  let area = "";
  if (box !== undefined && points.length > 0) {
    const pad = STROKE_WIDTH;
    const width = Math.max(box.width - pad * 2, 1);
    const height = Math.max(box.height - pad * 2, 1);
    const xs = points.map((point) => point.x);
    const ys = points.map((point) => point.y);
    const xMin = Math.min(...xs);
    const xMax = Math.max(...xs);
    const yMin = Math.min(...ys);
    const yMax = Math.max(...ys);
    const xSpan = xMax - xMin;
    const ySpan = yMax - yMin;
    const px = (x: number): number =>
      pad + (xSpan === 0 ? width / 2 : ((x - xMin) / xSpan) * width);
    const py = (y: number): number =>
      pad + (ySpan === 0 ? height / 2 : (1 - (y - yMin) / ySpan) * height);
    const segments = points.map(
      (point, index) => `${index === 0 ? "M" : "L"}${round(px(point.x))} ${round(py(point.y))}`,
    );
    line = segments.join(" ");
    if (points.length > 1) {
      const [first] = points;
      const last = points.at(-1);
      if (first !== undefined && last !== undefined) {
        area = `${line} L${round(px(last.x))} ${round(box.height)} L${round(px(first.x))} ${round(box.height)} Z`;
      }
    }
  }
  return (
    <View className={className} onLayout={onLayout} testID={testID}>
      {box === undefined ||
      box.width === 0 ||
      box.height === 0 ||
      points.length === 0 ? undefined : (
        <Svg
          width={box.width}
          height={box.height}
          viewBox={`0 0 ${box.width} ${box.height}`}
          colorClassName={colorClassName}
          accessibilityLabel={accessibilityLabel}
        >
          {area === "" ? undefined : <Path d={area} fill="currentColor" opacity={AREA_OPACITY} />}
          <Path
            d={line}
            fill="none"
            stroke="currentColor"
            strokeWidth={STROKE_WIDTH}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      )}
    </View>
  );
}
