import { defineSpecimens } from "../gallery/define-specimens";
import { EdgeFade } from "./edge-fade";
import { View } from "./view";

export const specimens = defineSpecimens({
  group: "surfaces",
  component: "EdgeFade",
  platforms: ["web", "ios", "android"],
  states: {
    End: () => (
      <View className="bg-card relative h-20 w-80 overflow-hidden rounded-lg">
        <View className="flex-row gap-2 p-3">
          <View className="bg-warning/40 h-14 w-22 rounded-xl" />
          <View className="bg-danger/40 h-14 w-22 rounded-xl" />
          <View className="bg-gain/40 h-14 w-22 rounded-xl" />
          <View className="bg-ink/40 h-14 w-22 rounded-xl" />
        </View>
        <EdgeFade edge="end" testID="gallery-edge-fade-end" />
      </View>
    ),
    Start: () => (
      <View className="bg-card relative h-20 w-80 overflow-hidden rounded-lg">
        <View className="flex-row gap-2 p-3">
          <View className="bg-warning/40 h-14 w-22 rounded-xl" />
          <View className="bg-danger/40 h-14 w-22 rounded-xl" />
          <View className="bg-gain/40 h-14 w-22 rounded-xl" />
          <View className="bg-ink/40 h-14 w-22 rounded-xl" />
        </View>
        <EdgeFade edge="start" testID="gallery-edge-fade-start" />
      </View>
    ),
  },
});
