import type { VideoPlayer } from "expo-video";
import { useEffect, useRef, useSyncExternalStore } from "react";

/**
 * Read a value off the player that re-reads whenever `event` fires. Subscribing through
 * `useSyncExternalStore` seeds from the player's current properties, so an event that fired before
 * React attached — e.g. a source that finished loading before the component mounted — is not
 * missed. The value React reads must stay stable between notifications: live properties like
 * `currentTime` move continuously without an event, so `getSnapshot` cannot read them directly —
 * React's consistency check would never see the same value twice and retry renders forever. The
 * cache only advances inside the event callback, before React is notified.
 */
export function usePlayerValue<T>(
  player: VideoPlayer,
  event: Parameters<VideoPlayer["addListener"]>[0],
  read: () => T,
): T {
  const cache = useRef(read());
  const readRef = useRef(read);
  useEffect(() => {
    readRef.current = read;
  });
  return useSyncExternalStore(
    (onChange) => {
      cache.current = readRef.current();
      const subscription = player.addListener(event, () => {
        cache.current = readRef.current();
        onChange();
      });
      return () => {
        subscription.remove();
      };
    },
    () => cache.current,
  );
}
