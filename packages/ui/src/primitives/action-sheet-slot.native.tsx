import type { ReactElement } from "react";

// Metro ships one bundle — a lazy boundary splits nothing on native, so the component stays a
// static import (and jest's CJS runtime cannot execute `import()` anyway).
import { ActionSheet } from "./action-sheet";
import type { ActionSheetProps } from "./action-sheet-slot.types";

/** `ActionSheet` behind the platform's loading boundary. */
export function ActionSheetSlot(props: ActionSheetProps): ReactElement {
  return <ActionSheet {...props} />;
}
