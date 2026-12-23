import { useState } from "react";

import { Button } from "../components/button";
import { defineSpecimens } from "../gallery/define-specimens";
import { Dialog } from "./dialog";

export const specimens = defineSpecimens({
  group: "overlays",
  component: "Dialog",
  platforms: ["web", "ios", "android"],
  drivers: {
    Default: [{ action: "click", target: "open-dialog", popup: "[role=dialog]" }],
  },
  states: {
    Default: () => {
      const [open, setOpen] = useState(false);
      return (
        <>
          <Button
            label="Open dialog"
            testID="open-dialog"
            variant="primary"
            size="lg"
            onPress={() => {
              setOpen(true);
            }}
          />
          <Dialog
            open={open}
            onOpenChange={setOpen}
            title="Dialog title"
            description="This dialog closes on Escape, backdrop press, or platform back."
          >
            <Button
              label="Close"
              testID="dialog-close"
              variant="primary"
              size="lg"
              onPress={() => {
                setOpen(false);
              }}
            />
          </Dialog>
        </>
      );
    },
  },
});
