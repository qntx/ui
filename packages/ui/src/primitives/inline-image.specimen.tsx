import { defineSpecimens } from "../gallery/define-specimens";
import { AVATAR_SRC } from "../gallery/fixtures/people";
import { InlineImage } from "./inline-image";
import { Text } from "./text";

export const specimens = defineSpecimens({
  group: "content",
  component: "InlineImage",
  platforms: ["web", "ios", "android"],
  states: {
    InText: () => (
      <Text className="text-ink text-body">
        Cats <InlineImage src={AVATAR_SRC} alt=":meowl:" /> everywhere
      </Text>
    ),
  },
});
