import type { Haptics } from "./haptics.types";

/** The web platform exposes no haptic feedback API — all calls are no-ops. */
export const haptics: Haptics = {
  selection: () => undefined,
  toggle: () => undefined,
  threshold: () => undefined,
  longPress: () => undefined,
  success: () => undefined,
  error: () => undefined,
};

/** The native gate binding is a no-op here — every call above already does nothing. */
export function bindHapticsEnabled(_read: () => boolean): void {
  // no-op
}
