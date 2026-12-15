import { useEffect, useSyncExternalStore } from "react";

let open = 0;
const listeners = new Set<() => void>();

const changed = (): void => {
  for (const listener of listeners) {
    listener();
  }
};

/** Counts this overlay as present while `isOpen`; unmounting always releases it. */
export function useOverlayPresence(isOpen: boolean): void {
  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    open += 1;
    changed();
    return () => {
      open -= 1;
      changed();
    };
  }, [isOpen]);
}

/** Whether any overlay that registers presence is currently open. */
export function useOverlayOpen(): boolean {
  return useSyncExternalStore(
    (onStoreChange) => {
      listeners.add(onStoreChange);
      return () => {
        listeners.delete(onStoreChange);
      };
    },
    () => open > 0,
  );
}
