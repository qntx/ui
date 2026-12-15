import { defineSpecimens } from "../gallery/define-specimens";
import { Text } from "../primitives/text";
import { View } from "../primitives/view";
import { Divider } from "./divider";

export const specimens = defineSpecimens({
  group: "surfaces",
  component: "Divider",
  platforms: ["web", "ios", "android"],
  states: {
    Horizontal: () => <Divider />,
    Vertical: () => {
      return (
        <View className="flex-row items-center gap-3">
          <Text className="text-muted text-body">Horizontal above</Text>
          <Divider orientation="vertical" className="h-6" />
          <Text className="text-muted text-body">Vertical between</Text>
        </View>
      );
    },
  },
});
