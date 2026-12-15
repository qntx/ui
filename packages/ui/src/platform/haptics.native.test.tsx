import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import {
  ImpactFeedbackStyle,
  impactAsync,
  NotificationFeedbackType,
  notificationAsync,
  selectionAsync,
} from "expo-haptics";

import { bindHapticsEnabled, haptics } from "./haptics";

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => {}),
  notificationAsync: jest.fn(async () => {}),
  performAndroidHapticsAsync: jest.fn(async () => {}),
  selectionAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: "light", Medium: "medium" },
  NotificationFeedbackType: { Success: "success", Error: "error" },
  AndroidHaptics: {
    Segment_Tick: "segment-tick",
    Confirm: "confirm",
    Reject: "reject",
    Toggle_On: "toggle-on",
    Toggle_Off: "toggle-off",
    Long_Press: "long-press",
    Virtual_Key: "virtual-key",
  },
}));

/** Steps past the minimum gap so the next haptic is a separate one. */
const later = (): void => {
  jest.advanceTimersByTime(100);
};

// Each test starts a minute after the last haptic of the previous one, whatever the fake clock
// did there.
let clock = Date.now();

describe("haptics (native)", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    clock += 60_000;
    jest.setSystemTime(clock);
    jest.clearAllMocks();
    bindHapticsEnabled(() => true);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("maps the shared calls to the platform feedback APIs", () => {
    haptics.selection();
    expect(selectionAsync).toHaveBeenCalled();
    later();
    haptics.toggle(true);
    later();
    haptics.toggle(false);
    expect(impactAsync).toHaveBeenCalledWith(ImpactFeedbackStyle.Light);
    later();
    haptics.threshold();
    expect(impactAsync).toHaveBeenCalledWith(ImpactFeedbackStyle.Light);
    later();
    haptics.longPress();
    expect(impactAsync).toHaveBeenCalledWith(ImpactFeedbackStyle.Medium);
    later();
    haptics.success();
    expect(notificationAsync).toHaveBeenCalledWith(NotificationFeedbackType.Success);
    later();
    haptics.error();
    expect(notificationAsync).toHaveBeenCalledWith(NotificationFeedbackType.Error);
  });

  it("swallows rejected feedback promises", async () => {
    jest.mocked(selectionAsync).mockRejectedValueOnce(new Error("no device"));
    haptics.selection();
    // The rejected promise must not become an unhandled rejection.
    await Promise.resolve();
    expect(selectionAsync).toHaveBeenCalled();
  });

  it("stays silent while the bound setting is off and recovers when it flips", () => {
    let on = false;
    bindHapticsEnabled(() => on);
    haptics.selection();
    expect(selectionAsync).not.toHaveBeenCalled();
    on = true;
    haptics.selection();
    expect(selectionAsync).toHaveBeenCalled();
  });

  it("drops a haptic arriving within 80ms of the previous one, from any source", () => {
    haptics.threshold();
    haptics.threshold();
    jest.advanceTimersByTime(50);
    haptics.selection();
    expect(impactAsync).toHaveBeenCalledTimes(1);
    expect(selectionAsync).not.toHaveBeenCalled();
    jest.advanceTimersByTime(40);
    haptics.selection();
    expect(selectionAsync).toHaveBeenCalledTimes(1);
  });
});
