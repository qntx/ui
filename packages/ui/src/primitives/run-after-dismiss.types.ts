/** Fires a dismissed sheet item's action once the sheet's own dismissal bookkeeping has settled. */
export type RunAfterDismiss = (action: (() => void) | undefined) => void;
