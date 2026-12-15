import { lazy, Suspense } from "react";
import type { ReactElement } from "react";

import type { ConfirmDialogProps } from "./confirm-dialog-slot.types";

// The confirmation dialog loads as a separate chunk the first time one is requested, so first
// paint never downloads it.
const LazyConfirmDialog = lazy(async () => {
  const mod = await import("./confirm-dialog");
  return { default: mod.ConfirmDialog };
});

/** `ConfirmDialog` behind the platform's loading boundary. */
export function ConfirmDialogSlot(props: ConfirmDialogProps): ReactElement {
  return (
    <Suspense fallback={null}>
      <LazyConfirmDialog {...props} />
    </Suspense>
  );
}
