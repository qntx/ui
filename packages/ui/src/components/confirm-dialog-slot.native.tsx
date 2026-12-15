import type { ReactElement } from "react";

// Metro ships one bundle — a lazy boundary splits nothing on native, so the component stays a
// static import (and jest's CJS runtime cannot execute `import()` anyway).
import { ConfirmDialog } from "./confirm-dialog";
import type { ConfirmDialogProps } from "./confirm-dialog-slot.types";

/** `ConfirmDialog` behind the platform's loading boundary. */
export function ConfirmDialogSlot(props: ConfirmDialogProps): ReactElement {
  return <ConfirmDialog {...props} />;
}
