import { defineSpecimens } from "../gallery/define-specimens";
import { Glass } from "./glass";
import { Text } from "./text";
import { View } from "./view";

export const specimens = defineSpecimens({
  group: "surfaces",
  component: "Glass",
  platforms: ["web", "ios", "android"],
  states: {
    Default: () => {
      return (
        <View className="bg-accent/20 p-4">
          <Glass className="border-line rounded-xl border p-4">
            <Text className="text-ink text-body">Glass surface</Text>
          </Glass>
        </View>
      );
    },
  },
});
