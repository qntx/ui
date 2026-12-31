import { useEffect, useSyncExternalStore } from "react";

import { useReducedMotion } from "../hooks/use-reduced-motion";
import { useItemVisible } from "../media/item-visibility";
import { emojiPlayback } from "./playback";

/**
 * Grants an animated playback slot only when animation is requested, reduced motion is off, the
 * enclosing list item is visible, and one of the 6 global slots is available. Releases on unmount
 * or whenever eligibility drops, and automatically claims a slot when another instance releases
 * one.
 */
export function useAnimated(id: string, wanted: boolean): boolean {
  const reducedMotion = useReducedMotion();
  const { visible } = useItemVisible();
  const eligible = wanted && !reducedMotion && visible;

  useEffect(() => {
    if (!eligible) {
      return undefined;
    }
    emojiPlayback.acquire(id);
    const unsubscribe = emojiPlayback.subscribe(() => {
      if (!emojiPlayback.playing(id)) {
        emojiPlayback.acquire(id);
      }
    });
    return () => {
      unsubscribe();
      emojiPlayback.release(id);
    };
  }, [eligible, id]);

  const playing = useSyncExternalStore(
    (listener) => emojiPlayback.subscribe(listener),
    () => emojiPlayback.playing(id),
    () => false,
  );

  return eligible && playing;
}
