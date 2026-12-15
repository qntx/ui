import { defineSpecimens } from "../gallery/define-specimens";
import { Text } from "./text";
import { View } from "./view";

export const specimens = defineSpecimens({
  group: "foundations",
  component: "Text",
  platforms: ["web", "ios", "android"],
  states: {
    Roles: () => {
      return (
        <View className="gap-2">
          <Text role="heading" level={1} className="text-ink text-2xl font-extrabold">
            Heading
          </Text>
          <Text className="text-ink text-body">Body text reads at rest.</Text>
          <Text className="text-muted text-xs">Muted caption</Text>
        </View>
      );
    },
    Truncated: () => (
      <Text numberOfLines={1} className="text-ink text-body w-48">
        A post body long enough to be cut off by a single-line clamp
      </Text>
    ),
  },
});
