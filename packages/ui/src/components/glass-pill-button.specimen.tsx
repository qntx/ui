import { defineSpecimens } from "../gallery/define-specimens";
import { noop } from "../gallery/fixtures/noop";
import { View } from "../primitives/view";
import { GlassPillButton } from "./glass-pill-button";

export const specimens = defineSpecimens({
  group: "actions",
  component: "GlassPillButton",
  platforms: ["web", "ios", "android"],
  states: {
    Default: () => {
      return (
        <View className="bg-accent/20 p-4">
          <GlassPillButton label="Follow" icon="profile" onPress={noop} />
        </View>
      );
    },
    LabelOnly: () => {
      return (
        <View className="bg-accent/20 p-4">
          <GlassPillButton label="Edit" onPress={noop} />
        </View>
      );
    },
    Count: () => {
      return (
        <View className="bg-accent/20 p-4">
          <GlassPillButton label="4" icon="back" onPress={noop} />
        </View>
      );
    },
  },
});
