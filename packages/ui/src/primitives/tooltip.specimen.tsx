import { defineSpecimens } from "../gallery/define-specimens";
import { Pressable } from "./pressable";
import { Text } from "./text";
import { Tooltip } from "./tooltip";

export const specimens = defineSpecimens({
  group: "overlays",
  component: "Tooltip",
  // The native implementation passes the children through — hover has no touch equivalent.
  platforms: ["web"],
  states: {
    Default: () => {
      return (
        <Tooltip label="Tooltip text">
          <Pressable feedback="none" accessibilityLabel="Tooltip target" testID="tooltip-trigger">
            <Text className="text-ink text-body">Hover me</Text>
          </Pressable>
        </Tooltip>
      );
    },
  },
});
