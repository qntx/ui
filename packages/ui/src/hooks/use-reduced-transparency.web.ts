import { useSyncExternalStore } from "react";

import type { UseReducedTransparency } from "./use-reduced-transparency.types";

const QUERY = "(prefers-reduced-transparency: reduce)";

function subscribe(onChange: () => void): () => void {
  const media = globalThis.matchMedia(QUERY);
  media.addEventListener("change", onChange);
  return () => {
    media.removeEventListener("change", onChange);
  };
}

/** `prefers-reduced-transparency` as a live value — glass degrades to an opaque surface. */
export const useReducedTransparency: UseReducedTransparency = () => {
  return useSyncExternalStore(
    subscribe,
    () => globalThis.matchMedia(QUERY).matches,
    () => false,
  );
};
