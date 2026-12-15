export type PlaybackTarget = {
  play: () => void;
  pause: () => void;
};

export type Playback = {
  /** User started playback (play control, unmute). Pauses every other target. */
  claim: (target: PlaybackTarget) => void;
  /** The target stopped or left: paused, ended, unmounted, or scrolled out while claimed. */
  release: (target: PlaybackTarget) => void;
  /** Register a visible autoplay candidate; re-offering updates its rank. */
  offer: (target: PlaybackTarget, rank: number) => void;
  /** Remove an autoplay candidate (no longer visible or unmounted). */
  withdraw: (target: PlaybackTarget) => void;
};

export function createPlayback(): Playback {
  let claimed: PlaybackTarget | undefined;
  let autoplaying: PlaybackTarget | undefined;
  // Map iteration order is insertion order, which serves as the rank tiebreaker.
  const candidates = new Map<PlaybackTarget, number>();

  const arbitrate = (): void => {
    if (claimed !== undefined) {
      return;
    }
    let best: PlaybackTarget | undefined;
    let bestRank = Number.POSITIVE_INFINITY;
    for (const [target, rank] of candidates) {
      if (rank < bestRank) {
        best = target;
        bestRank = rank;
      }
    }
    if (best === autoplaying) {
      return;
    }
    autoplaying?.pause();
    autoplaying = best;
    best?.play();
  };

  return {
    claim(target) {
      if (claimed === target) {
        return;
      }
      const previous = claimed;
      claimed = target;
      if (previous !== undefined) {
        previous.pause();
      }
      if (autoplaying !== undefined && autoplaying !== target) {
        autoplaying.pause();
      }
      autoplaying = undefined;
    },
    release(target) {
      // Releasing is always user/stop-driven, so the target also leaves the candidate pool;
      // otherwise a paused autoplay target would be re-arbitrated straight back into playing.
      const removed = candidates.delete(target);
      const changed = claimed === target || autoplaying === target || removed;
      if (claimed === target) {
        claimed = undefined;
      }
      if (autoplaying === target) {
        autoplaying = undefined;
      }
      if (changed) {
        arbitrate();
      }
    },
    offer(target, rank) {
      candidates.set(target, rank);
      arbitrate();
    },
    withdraw(target) {
      if (!candidates.delete(target)) {
        return;
      }
      if (autoplaying === target) {
        autoplaying.pause();
        autoplaying = undefined;
      }
      arbitrate();
    },
  };
}

export const playback: Playback = createPlayback();
