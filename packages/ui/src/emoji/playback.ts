import { createEmojiPlayback } from "@qntx/ui-emoji";

const pool = createEmojiPlayback(6);
const listeners = new Set<() => void>();

function notify(): void {
  const snapshot = new Set(listeners);
  for (const listener of snapshot) {
    listener();
  }
}

/**
 * Shared playback slot pool capping concurrent animated emoji to 6 instances with waiter
 * notification.
 */
export const emojiPlayback = {
  acquire(id: string): boolean {
    const wasPlaying = pool.playing(id);
    const granted = pool.acquire(id);
    if (granted && !wasPlaying) {
      notify();
    }
    return granted;
  },
  release(id: string): void {
    const wasPlaying = pool.playing(id);
    pool.release(id);
    if (wasPlaying) {
      notify();
    }
  },
  playing(id: string): boolean {
    return pool.playing(id);
  },
  size(): number {
    return pool.size();
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
