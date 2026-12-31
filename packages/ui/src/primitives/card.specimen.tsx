import { defineSpecimens } from "../gallery/define-specimens";
import { Card } from "./card";
import { Text } from "./text";

export const specimens = defineSpecimens({
  group: "surfaces",
  component: "Card",
  platforms: ["web", "ios", "android"],
  states: {
    Feed: () => {
      return (
        <Card kind="feed" className="p-4">
          <Text className="text-ink text-body">Feed card</Text>
        </Card>
      );
    },
    Group: () => {
      return (
        <Card kind="group" className="p-4">
          <Text className="text-ink text-body">Group card</Text>
        </Card>
      );
    },
    Outlined: () => {
      return (
        <Card kind="group" outlined className="p-4">
          <Text className="text-ink text-body">Outlined card</Text>
        </Card>
      );
    },
  },
});
