import { useSyncExternalStore } from "react";

import type { SystemDark } from "./use-system-dark.types";

export const SYSTEM_DARK_QUERY = "(prefers-color-scheme: dark)";

/** Whether a CSS media query currently matches, with live updates. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (callback) => {
      const mql = globalThis.matchMedia(query);
      mql.addEventListener("change", callback);
      return () => {
        mql.removeEventListener("change", callback);
      };
    },
    () => globalThis.matchMedia(query).matches,
    () =>
      typeof globalThis.matchMedia === "function"
        ? globalThis.matchMedia(query).matches
        : false,
  );
}

/** The live OS dark-mode state — which mode the `system` theme preference resolves to. */
export function useSystemDark(): SystemDark {
  return useMediaQuery(SYSTEM_DARK_QUERY);
}
