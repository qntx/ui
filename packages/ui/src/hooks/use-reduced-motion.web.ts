import { useSyncExternalStore } from "react";

import type { UseReducedMotion } from "./use-reduced-motion.types";

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void): () => void {
  const media = globalThis.matchMedia(QUERY);
  media.addEventListener("change", onChange);
  return () => {
    media.removeEventListener("change", onChange);
  };
}

/** `prefers-reduced-motion` as a live value — animations degrade to stills while it is set. */
export const useReducedMotion: UseReducedMotion = () => {
  return useSyncExternalStore(
    subscribe,
    () => globalThis.matchMedia(QUERY).matches,
    () => false,
  );
};
