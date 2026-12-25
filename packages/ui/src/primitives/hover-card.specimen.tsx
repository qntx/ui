import { defineSpecimens } from "../gallery/define-specimens";
import { HoverCard } from "./hover-card";
import { Pressable } from "./pressable";
import { Text } from "./text";

export const specimens = defineSpecimens({
  group: "overlays",
  component: "HoverCard",
  // The native implementation passes the trigger through — hover has no touch equivalent.
  platforms: ["web"],
  drivers: {
    Default: [
      { action: "hover", target: "hover-card-trigger", popup: "[data-testid=hover-card-popup]" },
    ],
  },
  states: {
    Default: () => {
      return (
        <HoverCard
          accessibilityLabel="Alice profile preview"
          trigger={
            <Pressable feedback="none" testID="hover-card-trigger">
              <Text className="text-ink text-body font-bold">@alice</Text>
            </Pressable>
          }
          content={<Text className="text-ink text-body">Alice from the fediverse</Text>}
          testID="hover-card-popup"
        />
      );
    },
  },
});
