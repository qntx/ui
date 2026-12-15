import {
  AndroidHaptics,
  ImpactFeedbackStyle,
  NotificationFeedbackType,
  impactAsync,
  notificationAsync,
  performAndroidHapticsAsync,
  selectionAsync,
} from "expo-haptics";
import { Platform } from "react-native";

import type { BindHapticsEnabled, Haptics } from "./haptics.types";

// Haptics are non-critical: a rejected promise (missing view, disabled
// feedback) must never surface to the caller.
const ignore = async (promise: Promise<void>): Promise<void> => {
  try {
    await promise;
  } catch {
    // Swallowed on purpose — see above.
  }
};

// The haptics setting lives in the app's settings store; the app binds the reader once at
// bootstrap. Unbound means enabled — a haptic must never fire only because the
// binding ran late.
let readEnabled: () => boolean = () => true;

/** Binds the settings gate; `read` is consulted at fire time, so flips apply immediately. */
export const bindHapticsEnabled: BindHapticsEnabled = (read) => {
  readEnabled = read;
};

/**
 * The shortest gap between two haptics, from any source. Each call reaches the Taptic Engine /
 * vibrator asynchronously, so bursts (repeated fast swipes, a threshold tick right before a tap)
 * queued up and played as one blurred buzz; a haptic within this window of the previous one is
 * dropped instead. 80ms keeps deliberate double taps, which land at least ~100ms apart.
 */
const MIN_GAP_MS = 80;
let lastFiredAt = Number.NEGATIVE_INFINITY;

const fire = (perform: () => Promise<void>): void => {
  if (!readEnabled()) {
    return;
  }
  const now = Date.now();
  if (now - lastFiredAt < MIN_GAP_MS) {
    return;
  }
  lastFiredAt = now;
  void ignore(perform());
};

const android = (type: AndroidHaptics): (() => void) => {
  return () => {
    fire(async () => performAndroidHapticsAsync(type));
  };
};

/** Haptic feedback for selection, thresholds and outcomes; platforms without haptics no-op. */
export const haptics: Haptics =
  Platform.OS === "android"
    ? {
        selection: android(AndroidHaptics.Segment_Tick),
        toggle: (on) => {
          fire(async () =>
            performAndroidHapticsAsync(on ? AndroidHaptics.Toggle_On : AndroidHaptics.Toggle_Off),
          );
        },
        // Gesture_Threshold_Activate is not in this expo-haptics enum; Confirm is the closest.
        threshold: android(AndroidHaptics.Confirm),
        longPress: android(AndroidHaptics.Long_Press),
        success: android(AndroidHaptics.Confirm),
        error: android(AndroidHaptics.Reject),
      }
    : {
        selection: () => {
          fire(selectionAsync);
        },
        toggle: () => {
          fire(async () => impactAsync(ImpactFeedbackStyle.Light));
        },
        threshold: () => {
          fire(async () => impactAsync(ImpactFeedbackStyle.Light));
        },
        longPress: () => {
          fire(async () => impactAsync(ImpactFeedbackStyle.Medium));
        },
        success: () => {
          fire(async () => notificationAsync(NotificationFeedbackType.Success));
        },
        error: () => {
          fire(async () => notificationAsync(NotificationFeedbackType.Error));
        },
      };
