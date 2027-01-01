import { useEffect, useState, useSyncExternalStore } from "react";

import { useReducedMotion } from "../hooks/use-reduced-motion";
import { useItemVisible } from "../media/item-visibility";
import { emojiPlayback } from "./playback";

export type UseAnimatedOptions = {
  /** Releases the slot and stops playback after this duration (ms) when positive and finite. */
  readonly durationMs?: number | undefined;
  /** Incrementing drops any held slot and re-acquires from frame 0 for bounded playback. */
  readonly replayNonce?: number | undefined;
};

/**
 * Grants an animated playback slot only when animation is requested, reduced motion is off, the
 * enclosing list item is visible, and one of the 6 global slots is available. Releases on unmount
 * or whenever eligibility drops, and automatically claims a slot when another instance releases
 * one. When `durationMs` is supplied, acquisition runs in a deferred timer, expires after
 * `durationMs`, and restarts cleanly whenever `replayNonce` increments.
 */
export function useAnimated(id: string, wanted: boolean, options?: UseAnimatedOptions): boolean {
  const reducedMotion = useReducedMotion();
  const { visible } = useItemVisible();
  const eligible = wanted && !reducedMotion && visible;
  const durationMs = options?.durationMs;
  const replayNonce = options?.replayNonce ?? 0;
  const bounded = durationMs !== undefined && Number.isFinite(durationMs) && durationMs > 0;
  const [boundedPlaying, setBoundedPlaying] = useState(false);

  useEffect(() => {
    if (!bounded) {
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
    }

    if (!eligible) {
      emojiPlayback.release(id);
      return undefined;
    }
    if (replayNonce > 0) {
      emojiPlayback.release(id);
    }
    let cancelled = false;
    let expired = false;
    let stopTimer: ReturnType<typeof setTimeout> | undefined;
    let unsubscribe: (() => void) | undefined;

    const tryAcquire = (): void => {
      if (cancelled || expired || emojiPlayback.playing(id)) {
        return;
      }
      if (!emojiPlayback.acquire(id)) {
        return;
      }
      setBoundedPlaying(true);
      stopTimer = setTimeout(() => {
        stopTimer = undefined;
        expired = true;
        setBoundedPlaying(false);
        emojiPlayback.release(id);
      }, durationMs);
    };

    const startTimer = setTimeout(() => {
      tryAcquire();
      if (!cancelled && !expired) {
        unsubscribe = emojiPlayback.subscribe(tryAcquire);
      }
    });

    return () => {
      cancelled = true;
      clearTimeout(startTimer);
      if (stopTimer !== undefined) {
        clearTimeout(stopTimer);
      }
      unsubscribe?.();
      emojiPlayback.release(id);
      setBoundedPlaying(false);
    };
  }, [bounded, durationMs, eligible, id, replayNonce]);

  const continuousPlaying = useSyncExternalStore(
    (listener) => (bounded ? () => undefined : emojiPlayback.subscribe(listener)),
    () => (bounded ? false : emojiPlayback.playing(id)),
    () => false,
  );

  return eligible && (bounded ? boundedPlaying : continuousPlaying);
}
