import { defineSpecimens } from "../gallery/define-specimens";
import { GlassSurface } from "./glass-surface";
import { Text } from "./text";
import { View } from "./view";

export const specimens = defineSpecimens({
  group: "surfaces",
  component: "GlassSurface",
  platforms: ["web", "ios", "android"],
  states: {
    Default: () => {
      return (
        <View className="bg-accent/20 p-4">
          <GlassSurface className="rounded-xl p-4">
            <Text className="text-ink text-body">Glass surface</Text>
          </GlassSurface>
        </View>
      );
    },
  },
});
