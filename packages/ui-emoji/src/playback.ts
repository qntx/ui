/**
 * A bounded slot controller for animated emoji playback — at most `cap` animations play at once.
 * `acquire` returns whether a slot was granted; `release` frees one for the next waiter.
 */
export function createEmojiPlayback(cap = 6): {
  readonly acquire: (id: string) => boolean;
  readonly release: (id: string) => void;
  readonly playing: (id: string) => boolean;
  readonly size: () => number;
} {
  const held = new Set<string>();
  return {
    acquire(id) {
      if (held.has(id)) {
        return true;
      }
      if (held.size >= cap) {
        return false;
      }
      held.add(id);
      return true;
    },
    release(id) {
      held.delete(id);
    },
    playing(id) {
      return held.has(id);
    },
    size() {
      return held.size;
    },
  };
}
