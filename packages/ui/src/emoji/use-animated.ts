import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { useReducedMotion } from "../hooks/use-reduced-motion";
import { useItemVisible } from "../media/item-visibility";
import { emojiPlayback } from "./playback";

export const PENDING_LOAD_TIMEOUT_MS = 8000;

export type UseAnimatedOptions = {
  /** Releases the slot and stops playback after this duration (ms) once loaded. */
  readonly durationMs?: number | undefined;
  /** Incrementing drops any held slot and re-acquires with a fresh generation. */
  readonly replayNonce?: number | undefined;
};

export type AnimatedPlayback = {
  readonly playing: boolean;
  /** Monotonic id incremented per granted bounded play/replay so renderers can force a fresh decode. */
  readonly generation: number;
  /** Replay nonce that acquired the active `generation` (`0` when inactive or on initial play). */
  readonly replayNonce: number;
  /** Call when the animated asset finishes loading so the `durationMs` timer starts after load. */
  readonly notifyLoaded: (expectedGeneration?: number) => void;
};

let nextPlaybackGeneration = 0;

function allocatePlaybackGeneration(): number {
  nextPlaybackGeneration += 1;
  return nextPlaybackGeneration;
}

const noop = (_expectedGeneration?: number): void => undefined;

function startBoundedPlayback({
  id,
  durationMs,
  replayNonce,
  onLoadCallbackRef,
  setBoundedState,
}: {
  readonly id: string;
  readonly durationMs: number;
  readonly replayNonce: number;
  readonly onLoadCallbackRef: { current: ((expectedGeneration?: number) => void) | undefined };
  readonly setBoundedState: (next: {
    readonly playing: boolean;
    readonly generation: number;
    readonly replayNonce: number;
  }) => void;
}): () => void {
  if (replayNonce > 0) {
    emojiPlayback.release(id);
  }

  let cancelled = false;
  let expired = false;
  let activeGen = 0;
  let startRaf: number | undefined;
  let startTimer: ReturnType<typeof setTimeout> | undefined;
  let pendingTimer: ReturnType<typeof setTimeout> | undefined;
  let stopTimer: ReturnType<typeof setTimeout> | undefined;
  let unsubscribe: (() => void) | undefined;

  const releaseCurrent = (gen: number): void => {
    if (cancelled || activeGen !== gen) {
      return;
    }
    expired = true;
    activeGen = 0;
    onLoadCallbackRef.current = undefined;
    setBoundedState({ playing: false, generation: 0, replayNonce: 0 });
    emojiPlayback.release(id);
  };

  const tryAcquire = (): void => {
    if (cancelled || expired || emojiPlayback.playing(id)) {
      return;
    }
    if (!emojiPlayback.acquire(id)) {
      return;
    }
    const gen = allocatePlaybackGeneration();
    activeGen = gen;
    let loaded = false;

    onLoadCallbackRef.current = (expectedGeneration?: number) => {
      if (
        cancelled ||
        expired ||
        loaded ||
        activeGen !== gen ||
        (expectedGeneration !== undefined && expectedGeneration !== gen)
      ) {
        return;
      }
      loaded = true;
      if (pendingTimer !== undefined) {
        clearTimeout(pendingTimer);
        pendingTimer = undefined;
      }
      stopTimer = setTimeout(() => {
        stopTimer = undefined;
        releaseCurrent(gen);
      }, durationMs);
    };

    pendingTimer = setTimeout(() => {
      pendingTimer = undefined;
      if (!loaded) {
        releaseCurrent(gen);
      }
    }, PENDING_LOAD_TIMEOUT_MS);

    setBoundedState({ playing: true, generation: gen, replayNonce });
  };

  const begin = (): void => {
    tryAcquire();
    if (!cancelled && !expired) {
      unsubscribe = emojiPlayback.subscribe(tryAcquire);
    }
  };

  if (replayNonce > 0 && typeof globalThis.requestAnimationFrame === "function") {
    startRaf = globalThis.requestAnimationFrame(() => {
      startRaf = undefined;
      startTimer = setTimeout(begin);
    });
  } else {
    startTimer = setTimeout(begin);
  }

  return () => {
    cancelled = true;
    if (startRaf !== undefined && typeof globalThis.cancelAnimationFrame === "function") {
      globalThis.cancelAnimationFrame(startRaf);
    }
    if (startTimer !== undefined) {
      clearTimeout(startTimer);
    }
    if (pendingTimer !== undefined) {
      clearTimeout(pendingTimer);
    }
    if (stopTimer !== undefined) {
      clearTimeout(stopTimer);
    }
    onLoadCallbackRef.current = undefined;
    unsubscribe?.();
    emojiPlayback.release(id);
    setBoundedState({ playing: false, generation: 0, replayNonce: 0 });
  };
}

/**
 * Grants an animated playback slot only when animation is requested, reduced motion is off, the
 * enclosing list item is visible, and one of the 6 global slots is available. Releases on unmount
 * or whenever eligibility drops, and automatically claims a slot when another instance releases
 * one. When `durationMs` is supplied, acquisition runs asynchronously with a fresh monotonic
 * `generation`, starts its `durationMs` expiry clock once `notifyLoaded()` fires (bounded by
 * `PENDING_LOAD_TIMEOUT_MS` for stalled loads), and restarts cleanly whenever `replayNonce`
 * increments.
 */
export function useAnimated(
  id: string,
  wanted: boolean,
  options?: UseAnimatedOptions,
): AnimatedPlayback {
  const reducedMotion = useReducedMotion();
  const { visible } = useItemVisible();
  const eligible = wanted && !reducedMotion && visible;
  const durationMs = options?.durationMs;
  const replayNonce = options?.replayNonce ?? 0;
  const bounded = durationMs !== undefined && Number.isFinite(durationMs) && durationMs > 0;
  const [boundedState, setBoundedState] = useState({
    playing: false,
    generation: 0,
    replayNonce: 0,
  });
  const onLoadCallbackRef = useRef<((expectedGeneration?: number) => void) | undefined>(undefined);

  useEffect(() => {
    if (!bounded) {
      onLoadCallbackRef.current = undefined;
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
      onLoadCallbackRef.current = undefined;
      emojiPlayback.release(id);
      return undefined;
    }

    return startBoundedPlayback({
      id,
      durationMs,
      replayNonce,
      onLoadCallbackRef,
      setBoundedState,
    });
  }, [bounded, durationMs, eligible, id, replayNonce]);

  const continuousPlaying = useSyncExternalStore(
    (listener) => (bounded ? () => undefined : emojiPlayback.subscribe(listener)),
    () => (bounded ? false : emojiPlayback.playing(id)),
    () => false,
  );

  const notifyLoaded = (expectedGeneration?: number): void => {
    onLoadCallbackRef.current?.(expectedGeneration);
  };

  if (bounded) {
    const active = eligible && boundedState.playing && boundedState.replayNonce === replayNonce;
    return {
      playing: active,
      generation: active ? boundedState.generation : 0,
      replayNonce: active ? boundedState.replayNonce : 0,
      notifyLoaded,
    };
  }
  return {
    playing: eligible && continuousPlaying,
    generation: 0,
    replayNonce: 0,
    notifyLoaded: noop,
  };
}
