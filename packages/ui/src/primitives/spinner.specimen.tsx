import { defineSpecimens } from "../gallery/define-specimens";
import { Spinner } from "./spinner";
import { View } from "./view";

export const specimens = defineSpecimens({
  group: "feedback",
  component: "Spinner",
  platforms: ["web", "ios", "android"],
  states: {
    Sizes: () => (
      <View className="flex-row items-center gap-3">
        <Spinner size="sm" />
        <Spinner />
        <Spinner size="lg" />
      </View>
    ),
  },
});
