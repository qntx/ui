import { useState } from "react";

import { defineSpecimens } from "../gallery/define-specimens";
import { Text } from "../primitives/text";
import { Button } from "./button";
import { ConfirmDialog } from "./confirm-dialog";

export const specimens = defineSpecimens({
  group: "overlays",
  component: "ConfirmDialog",
  platforms: ["web", "ios", "android"],
  drivers: {
    Default: [{ action: "click", target: "open-confirm-dialog", popup: "[role=dialog]" }],
  },
  states: {
    Default: () => {
      const [open, setOpen] = useState(false);
      const [confirmed, setConfirmed] = useState(false);
      return (
        <>
          <Button
            label="Open confirm dialog"
            testID="open-confirm-dialog"
            variant="primary"
            size="lg"
            onPress={() => {
              setOpen(true);
            }}
          />
          {confirmed ? <Text className="text-muted text-xs">Confirmed</Text> : undefined}
          <ConfirmDialog
            open={open}
            onOpenChange={setOpen}
            title="Delete post?"
            description="This action cannot be undone."
            confirmLabel="Delete"
            destructive
            onConfirm={() => {
              setConfirmed(true);
            }}
          />
        </>
      );
    },
  },
});
