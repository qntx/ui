import { defineSpecimens } from "../gallery/define-specimens";
import { SoftEdgeBand } from "./soft-edge-band";
import { View } from "./view";

export const specimens = defineSpecimens({
  group: "surfaces",
  component: "SoftEdgeBand",
  platforms: ["web", "ios", "android"],
  states: {
    Top: () => (
      <View className="bg-card relative h-24 w-80 overflow-hidden">
        <View className="flex-row gap-2 p-3 pt-12">
          <View className="bg-warning/40 h-14 w-22 rounded-xl" />
          <View className="bg-danger/40 h-14 w-22 rounded-xl" />
          <View className="bg-gain/40 h-14 w-22 rounded-xl" />
        </View>
        <View className="absolute inset-x-0 top-0 h-14">
          <SoftEdgeBand edge="top" fade={16} testID="gallery-soft-edge-top" />
        </View>
      </View>
    ),
    Bottom: () => (
      <View className="bg-card relative h-24 w-80 overflow-hidden">
        <View className="flex-row gap-2 p-3">
          <View className="bg-warning/40 h-14 w-22 rounded-xl" />
          <View className="bg-danger/40 h-14 w-22 rounded-xl" />
          <View className="bg-gain/40 h-14 w-22 rounded-xl" />
        </View>
        <View className="absolute inset-x-0 bottom-0 h-14">
          <SoftEdgeBand edge="bottom" fade={16} testID="gallery-soft-edge-bottom" />
        </View>
      </View>
    ),
  },
});
