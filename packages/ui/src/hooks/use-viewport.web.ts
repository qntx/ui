import { useSyncExternalStore } from "react";

import type { Viewport } from "./use-viewport.types";

function subscribe(listener: () => void): () => void {
  globalThis.addEventListener("resize", listener);
  return () => {
    globalThis.removeEventListener("resize", listener);
  };
}

let snapshot: Viewport = { width: 0, height: 0, scale: 1 };

function getSnapshot(): Viewport {
  const { innerWidth: width, innerHeight: height, devicePixelRatio: scale } = globalThis;
  if (width !== snapshot.width || height !== snapshot.height || scale !== snapshot.scale) {
    snapshot = { width, height, scale };
  }
  return snapshot;
}

const SERVER_SNAPSHOT: Viewport = { width: 0, height: 0, scale: 1 };

/** The viewport's size in px and device pixel ratio, live on window resize. */
export function useViewport(): Viewport {
  return useSyncExternalStore(subscribe, getSnapshot, () => SERVER_SNAPSHOT);
}
