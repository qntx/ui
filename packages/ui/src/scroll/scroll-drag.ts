import { createContext, use } from "react";

export type ScrollDragEnd = (onEnd: () => void) => void;

/**
 * Scroll containers publish a one-shot "current drag ended" subscription so children whose touch
 * stream ended when the scroll view intercepted it (responder terminate on iOS, ACTION_CANCEL on
 * Android) can release held press feedback when the finger actually lifts — the lift the child can
 * no longer observe — instead of when the list stole the touch.
 */
export const ScrollDragContext = createContext<ScrollDragEnd | undefined>(undefined);

export function useScrollDragEnd(): ScrollDragEnd | undefined {
  return use(ScrollDragContext);
}

export function createScrollDragEnd(): {
  subscribe: ScrollDragEnd;
  emit: () => void;
} {
  const listeners = new Set<() => void>();
  return {
    subscribe(onEnd) {
      const wrapped = (): void => {
        listeners.delete(wrapped);
        onEnd();
      };
      listeners.add(wrapped);
    },
    emit() {
      for (const listener of listeners) {
        listener();
      }
    },
  };
}
