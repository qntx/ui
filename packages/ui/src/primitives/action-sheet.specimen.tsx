import { useState } from "react";

import { Button } from "../components/button";
import { defineSpecimens } from "../gallery/define-specimens";
import { ActionSheet } from "./action-sheet";

const noop = (): void => undefined;

export const specimens = defineSpecimens({
  group: "overlays",
  component: "ActionSheet",
  platforms: ["web", "ios", "android"],
  drivers: {
    Default: [{ action: "click", target: "open-actions", popup: "[role=dialog]" }],
  },
  states: {
    Default: () => {
      const [open, setOpen] = useState(false);
      return (
        <>
          <Button
            label="Open actions"
            testID="open-actions"
            variant="primary"
            size="lg"
            onPress={() => {
              setOpen(true);
            }}
          />
          <ActionSheet
            open={open}
            onOpenChange={setOpen}
            title="Chat actions"
            items={[
              {
                key: "read",
                label: "Mark read",
                icon: "check",
                onSelect: noop,
                testID: "action-read",
              },
              {
                key: "mute",
                label: "Mute",
                icon: "mute",
                onSelect: noop,
                testID: "action-mute",
              },
              {
                key: "delete",
                label: "Delete for me",
                destructive: true,
                onSelect: noop,
                testID: "action-delete",
              },
            ]}
          />
        </>
      );
    },
  },
});
