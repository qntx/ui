import type { RunAfterDismiss } from "./run-after-dismiss.types";

/**
 * A closing sheet rewinds its history overlay on a microtask; an item that presents another overlay
 * must fire after that release or the rewind pops the new overlay's stack entry and kills it.
 */
export const runAfterDismiss: RunAfterDismiss = (action) => {
  if (action !== undefined) {
    setTimeout(action);
  }
};
