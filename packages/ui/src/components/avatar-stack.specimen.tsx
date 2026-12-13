import { defineSpecimens } from "../gallery/define-specimens";
import { PEOPLE } from "../gallery/fixtures/people";
import { AvatarStack } from "./avatar-stack";

export const specimens = defineSpecimens({
  group: "identity",
  component: "AvatarStack",
  platforms: ["web", "ios", "android"],
  states: {
    Overflow: () => <AvatarStack people={PEOPLE} max={6} />,
    Few: () => <AvatarStack people={PEOPLE.slice(0, 3)} size="md" />,
  },
});
