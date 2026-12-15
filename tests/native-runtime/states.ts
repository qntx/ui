/**
 * States the runtime proof shoots. The fixture app keeps its own copy in
 * `tests/consumer/expo/src/App.tsx` because it ships as a standalone package and cannot import repo
 * code; a drifted state name fails the real run with the ready-marker timeout.
 */
export const RUNTIME_STATES = ["screen", "sheet-open"] as const;
export type RuntimeState = (typeof RUNTIME_STATES)[number];
