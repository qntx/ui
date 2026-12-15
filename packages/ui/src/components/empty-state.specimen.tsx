import { defineSpecimens } from "../gallery/define-specimens";
import { noop } from "../gallery/fixtures/noop";
import { EmptyState } from "./empty-state";

export const specimens = defineSpecimens({
  group: "feedback",
  component: "EmptyState",
  platforms: ["web", "ios", "android"],
  states: {
    Default: () => {
      return (
        <EmptyState
          icon="notifications"
          title="Nothing here yet"
          description="Notifications about your posts will show up here."
          action={{ label: `Refresh`, onPress: noop }}
        />
      );
    },
  },
});
