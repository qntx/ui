import { defineSpecimens } from "../gallery/define-specimens";
import { SquircleView } from "./squircle-view";
import { Text } from "./text";

export const specimens = defineSpecimens({
  group: "surfaces",
  component: "SquircleView",
  platforms: ["web", "ios", "android"],
  states: {
    Default: () => {
      return (
        <SquircleView className="bg-card rounded-sheet p-4">
          <Text className="text-ink text-body">Squircle</Text>
        </SquircleView>
      );
    },
  },
});
