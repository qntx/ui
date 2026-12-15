import { defineSpecimens } from "../gallery/define-specimens";
import { AVATAR_SRC } from "../gallery/fixtures/people";
import { View } from "../primitives/view";
import { Avatar } from "./avatar";

export const specimens = defineSpecimens({
  group: "identity",
  component: "Avatar",
  platforms: ["web", "ios", "android"],
  states: {
    Sizes: () => (
      <View className="flex-row flex-wrap items-center gap-3">
        <Avatar name="Alice" size="xs" src={AVATAR_SRC} />
        <Avatar name="Bob" size="sm" />
        <Avatar name="Carol" src={AVATAR_SRC} />
        <Avatar name="Dan" size="lg" />
        <Avatar name="Erin" size="xl" ring src={AVATAR_SRC} />
      </View>
    ),
    Fallback: () => <Avatar name="Fallback" />,
  },
});
