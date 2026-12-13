import { createContext, use, useSyncExternalStore } from "react";

const TICK_MS = 1000;

/**
 * Pins every `useNow` reader below to a fixed unix time in seconds — used by specimens and tests
 * that must render a deterministic clock. When unset, `useNow` ticks from `Date.now()`.
 */
export const NowContext = createContext<number | undefined>(undefined);

type Listener = () => void;

const listeners = new Set<Listener>();
let timer: ReturnType<typeof setInterval> | undefined;

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  timer ??= setInterval(() => {
    for (const listener of listeners) {
      listener();
    }
  }, TICK_MS);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

const subscribeNever = (): (() => void) => () => {
  // A pinned "now" never ticks, so there is nothing to unsubscribe.
};

/**
 * Current unix time in seconds, refreshed by a single module-level ticker. `intervalMs` sets the
 * update granularity: the hook re-renders when the `Date.now() / intervalMs` window advances, so a
 * timeline of hundreds of `RelativeTime`s still shares one interval. A set `NowContext` wins and
 * subscribes to nothing.
 */
export function useNow(intervalMs = 60_000): number {
  const pinned = use(NowContext);
  const tick = useSyncExternalStore(
    pinned === undefined ? subscribe : subscribeNever,
    // Round down so a quantized "now" never overstates a timestamp's age.
    () => Math.floor(Date.now() / intervalMs),
    () => 0,
  );
  return pinned ?? Math.floor((tick * intervalMs) / 1000);
}
