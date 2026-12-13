import type { RunAfterDismiss } from "./run-after-dismiss.types";

/** Native sheets dismiss independently of any follow-up surface, so the action runs inline. */
export const runAfterDismiss: RunAfterDismiss = (action) => {
  action?.();
};
