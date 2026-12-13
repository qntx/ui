import { defineSpecimens } from "../gallery/define-specimens";
import { noop } from "../gallery/fixtures/noop";
import { IconButton } from "./icon-button";
import { SheetHeader } from "./sheet-header";

export const specimens = defineSpecimens({
  group: "navigation",
  component: "SheetHeader",
  platforms: ["web", "ios", "android"],
  states: {
    Default: () => <SheetHeader title="Manage blocks" onClose={noop} />,
    WithTrailingAction: () => {
      return (
        <SheetHeader
          title="Manage blocks"
          onClose={noop}
          trailing={
            <IconButton variant="glass" icon="plus" accessibilityLabel="Add" onPress={noop} />
          }
        />
      );
    },
  },
});
