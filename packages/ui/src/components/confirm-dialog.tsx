import type { ReactElement } from "react";

import { Dialog } from "../primitives/dialog";
import { View } from "../primitives/view";
import { useUiStrings } from "../provider/ui-hooks";
import { Button } from "./button";

export type ConfirmDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Runs once the dialog has fully closed. */
  onClosed?: (() => void) | undefined;
  title: string;
  description?: string | undefined;
  confirmLabel: string;
  cancelLabel?: string | undefined;
  destructive?: boolean | undefined;
  onConfirm: () => void;
  testID?: string | undefined;
};

export function ConfirmDialog({
  open,
  onOpenChange,
  onClosed,
  title,
  description,
  confirmLabel,
  cancelLabel,
  destructive,
  onConfirm,
  testID,
}: ConfirmDialogProps): ReactElement {
  const strings = useUiStrings();
  return (
    // Destructive confirmations must not close on Escape/backdrop (UI-DIALOG).
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      onClosed={onClosed}
      title={title}
      description={description}
      size="sm"
      dismissible={destructive === true ? false : undefined}
    >
      <View className="gap-3" testID={testID}>
        <Button
          label={confirmLabel}
          variant={destructive === true ? "danger" : "primary"}
          size="lg"
          fullWidth
          testID="confirm-dialog-confirm"
          onPress={() => {
            onConfirm();
            onOpenChange(false);
          }}
        />
        <Button
          label={cancelLabel ?? strings.cancel}
          variant="outline"
          size="lg"
          fullWidth
          testID="confirm-dialog-cancel"
          onPress={() => {
            onOpenChange(false);
          }}
        />
      </View>
    </Dialog>
  );
}
