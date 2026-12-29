import type { RunAfterDismiss } from "./run-after-dismiss.types";

/**
 * A closing sheet rewinds its history overlay on a microtask; that rewind can queue a task after
 * this timeout. An item that presents another overlay must fire one task later still, or the rewind
 * pops the new overlay's stack entry and kills it.
 */
export const runAfterDismiss: RunAfterDismiss = (action) => {
  if (action !== undefined) {
    setTimeout(() => {
      setTimeout(action);
    });
  }
};
