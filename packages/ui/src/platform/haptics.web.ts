import type { BindHapticsEnabled, Haptics } from "./haptics.types";

/** Haptic feedback for selection, thresholds and outcomes; platforms without haptics no-op. */
export const haptics: Haptics = {
  selection: () => undefined,
  toggle: () => undefined,
  threshold: () => undefined,
  longPress: () => undefined,
  success: () => undefined,
  error: () => undefined,
};

/** Binds the settings gate; `read` is consulted at fire time, so flips apply immediately. */
export const bindHapticsEnabled: BindHapticsEnabled = () => {
  // no-op
};
