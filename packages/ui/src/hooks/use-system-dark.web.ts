import { useSyncExternalStore } from "react";

import type { SystemDark } from "./use-system-dark.types";

const QUERY = "(prefers-color-scheme: dark)";

/** The live OS dark-mode state — which mode the `system` theme preference resolves to. */
export function useSystemDark(): SystemDark {
  return useSyncExternalStore(
    (callback) => {
      const mql = globalThis.matchMedia(QUERY);
      mql.addEventListener("change", callback);
      return () => {
        mql.removeEventListener("change", callback);
      };
    },
    () => globalThis.matchMedia(QUERY).matches,
    () => false,
  );
}
