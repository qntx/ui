import { defineSpecimens } from "../gallery/define-specimens";
import { LineChart } from "./line-chart";
import type { LineChartPoint } from "./line-chart.types";
import { View } from "./view";

const series = (ys: ReadonlyArray<number>): ReadonlyArray<LineChartPoint> =>
  ys.map((y, index) => ({ x: 1_700_000_000_000 + index * 3_600_000, y }));

export const specimens = defineSpecimens({
  group: "surfaces",
  component: "LineChart",
  platforms: ["web", "ios", "android"],
  states: {
    Rising: () => (
      <View className="gap-3 p-4">
        <LineChart
          points={series([30, 28, 34, 31, 38, 36, 42])}
          className="h-28"
          colorClassName="text-gain"
          accessibilityLabel="Rising sample series"
        />
      </View>
    ),
    Falling: () => (
      <View className="gap-3 p-4">
        <LineChart
          points={series([42, 36, 38, 31, 34, 28, 30])}
          className="h-28"
          colorClassName="text-danger"
          accessibilityLabel="Falling sample series"
        />
      </View>
    ),
    Flat: () => (
      <View className="gap-3 p-4">
        <LineChart
          points={series([20, 20, 20, 20])}
          className="h-28"
          colorClassName="text-gain"
          accessibilityLabel="Flat sample series"
        />
      </View>
    ),
  },
});
