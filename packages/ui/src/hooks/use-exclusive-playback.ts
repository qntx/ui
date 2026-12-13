import { useEffect, useRef, useState } from "react";

import { playback } from "../media/playback";
import type { PlaybackTarget } from "../media/playback";

export type ExclusivePlayback = {
  /** Take over the coordinator: every other playing target is paused. */
  claim: () => void;
  /** Let the coordinator re-arbitrate. */
  release: () => void;
};

/**
 * A coordinator claim for user-initiated playback surfaces that are not media elements — e.g. an
 * embedded iframe player. While claimed, other media pause; when another target claims, this
 * target's `pause` fires `onPreempt` so the owner can tear its player down. The claim releases on
 * unmount. The target never offers autoplay, so its `play` is never invoked by the coordinator.
 */
export function useExclusivePlayback(onPreempt: () => void): ExclusivePlayback {
  // The coordinator calls `pause` imperatively, outside React's effect lifecycle, so the latest
  // callback rides on a ref rather than useEffectEvent (which may only run inside effects).
  const onPreemptRef = useRef(onPreempt);
  useEffect(() => {
    onPreemptRef.current = onPreempt;
  });
  const [target] = useState<PlaybackTarget>(() => ({
    play: () => undefined,
    pause: () => {
      onPreemptRef.current();
    },
  }));
  useEffect(
    () => () => {
      playback.release(target);
    },
    [target],
  );
  return {
    claim: () => {
      playback.claim(target);
    },
    release: () => {
      playback.release(target);
    },
  };
}
