import { defineSpecimens } from "../gallery/define-specimens";
import { View } from "../primitives/view";
import { ProgressRing } from "./progress-ring";

export const specimens = defineSpecimens({
  group: "feedback",
  component: "ProgressRing",
  platforms: ["web", "ios", "android"],
  states: {
    Values: () => {
      return (
        <View className="flex-row items-center gap-3">
          <ProgressRing value={0} accessibilityLabel="Upload progress" />
          <ProgressRing value={0.4} accessibilityLabel="Upload progress" />
          <ProgressRing value={1} accessibilityLabel="Upload progress" />
        </View>
      );
    },
    CustomSize: () => {
      return (
        <ProgressRing value={0.7} size={40} strokeWidth={4} accessibilityLabel="Upload progress" />
      );
    },
  },
});
