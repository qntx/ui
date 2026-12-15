import { lazy, Suspense } from "react";
import type { ReactElement } from "react";

import type { ActionSheetProps } from "./action-sheet-slot.types";

// The action sheet loads as a separate chunk the first time it opens, so first paint never
// downloads it.
const LazyActionSheet = lazy(async () => {
  const mod = await import("./action-sheet");
  return { default: mod.ActionSheet };
});

/** `ActionSheet` behind the platform's loading boundary. */
export function ActionSheetSlot(props: ActionSheetProps): ReactElement {
  return (
    <Suspense fallback={null}>
      <LazyActionSheet {...props} />
    </Suspense>
  );
}
