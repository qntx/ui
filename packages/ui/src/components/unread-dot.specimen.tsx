import { defineSpecimens } from "../gallery/define-specimens";
import { UnreadDot } from "./unread-dot";

export const specimens = defineSpecimens({
  group: "feedback",
  component: "UnreadDot",
  platforms: ["web", "ios", "android"],
  states: {
    Default: () => <UnreadDot accessibilityLabel="Unread" />,
  },
});
