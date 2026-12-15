import { defineSpecimens } from "../gallery/define-specimens";
import { View } from "../primitives/view";
import { Counter } from "./counter";

export const specimens = defineSpecimens({
  group: "content",
  component: "Counter",
  platforms: ["web", "ios", "android"],
  states: {
    Values: () => (
      <View className="flex-row items-center gap-3">
        <Counter value={999} />
        <Counter value={4500} />
        <Counter value={1_230_000} />
      </View>
    ),
  },
});
