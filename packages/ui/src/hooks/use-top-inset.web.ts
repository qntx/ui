import type { TopInset } from "./use-top-inset.types";

/** Web has no status bar to clear — the top inset is always `0`. */
export function useTopInset(): TopInset {
  return 0;
}
