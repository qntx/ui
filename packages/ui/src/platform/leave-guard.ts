import { createContext, use, useEffect, useRef } from "react";

/** A blocked leave: `proceed` releases the guard and replays the navigation it interrupted. */
export type LeaveAttempt = { readonly proceed: () => void };

/**
 * Registers a guard on the current screen; the returned function releases it synchronously.
 * `undefined` outside an app shell (the gallery, tests) — `useLeaveGuard` then no-ops.
 */
export type LeaveGuardRegistrar = (onAttempt: (attempt: LeaveAttempt) => void) => () => void;

export const LeaveGuardContext = createContext<LeaveGuardRegistrar | undefined>(undefined);

/**
 * While `enabled`, leave attempts on the current screen reach `onAttempt`, which can proceed them,
 * ask first or drop them. `release()` unregisters synchronously and keeps the guard released for
 * the rest of the mount — the owner's own exit after saving or publishing.
 */
export function useLeaveGuard(
  enabled: boolean,
  onAttempt: (attempt: LeaveAttempt) => void,
): { readonly release: () => void } {
  const registrar = use(LeaveGuardContext);
  const state = useRef({
    onAttempt,
    released: false,
    unregister: undefined as (() => void) | undefined,
  });
  useEffect(() => {
    state.current.onAttempt = onAttempt;
  });
  useEffect(() => {
    const s = state.current;
    if (!enabled || s.released || registrar === undefined) {
      return;
    }
    s.unregister = registrar((attempt) => {
      s.onAttempt(attempt);
    });
    return () => {
      s.unregister?.();
      s.unregister = undefined;
    };
  }, [enabled, registrar]);
  return {
    release: () => {
      const s = state.current;
      s.released = true;
      s.unregister?.();
      s.unregister = undefined;
    },
  };
}
