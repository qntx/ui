import { defineSpecimens } from "../gallery/define-specimens";
import { Pressable } from "./pressable";
import { Text } from "./text";
import { Tooltip } from "./tooltip";

export const specimens = defineSpecimens({
  group: "overlays",
  component: "Tooltip",
  // The native implementation passes the children through — hover has no touch equivalent.
  platforms: ["web"],
  drivers: {
    Default: [{ action: "hover", target: "tooltip-trigger", popup: "[data-testid=tooltip-popup]" }],
  },
  states: {
    Default: () => {
      return (
        <Tooltip label="Tooltip text" testID="tooltip-popup">
          <Pressable feedback="none" testID="tooltip-trigger">
            <Text className="text-ink text-body">Hover me</Text>
          </Pressable>
        </Tooltip>
      );
    },
  },
});
