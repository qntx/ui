import type { SharedValue } from "react-native-reanimated";
import { describe, expect, it } from "vite-plus/test";

import {
  FLOATING_TAB_BAR,
  IOS_TAB_BAR,
  IOS_TAB_BAR_TOAST_CLEARANCE,
  scrollChromeStep,
  tabBarFrame,
  tabBarToastOffset,
} from "./scroll-chrome";

describe("tabBarToastOffset", () => {
  it("derives the Android offset from the floating tab bar tokens", () => {
    expect(tabBarToastOffset("android")).toBe(
      FLOATING_TAB_BAR.height + FLOATING_TAB_BAR.marginBottom,
    );
  });

  it("uses the measured iOS system tab bar clearance", () => {
    expect(tabBarToastOffset("ios")).toBe(IOS_TAB_BAR_TOAST_CLEARANCE);
    expect(IOS_TAB_BAR_TOAST_CLEARANCE).toBeGreaterThan(0);
  });

  it("is zero where no tab bar overlays the screen", () => {
    expect(tabBarToastOffset("web")).toBe(0);
    expect(tabBarToastOffset("windows")).toBe(0);
  });
});

describe("tabBarFrame", () => {
  it("returns the floating bar frame on Android", () => {
    expect(tabBarFrame("android")).toStrictEqual(FLOATING_TAB_BAR);
  });

  it("returns the measured iOS system bar frame elsewhere", () => {
    expect(tabBarFrame("ios")).toStrictEqual(IOS_TAB_BAR);
    expect(tabBarFrame("web")).toStrictEqual(IOS_TAB_BAR);
  });
});

describe("scrollChromeStep", () => {
  function signal(initial: number): { get: () => number; set: (next: number) => void } {
    let value = initial;
    return {
      get: () => value,
      set: (next) => {
        value = next;
      },
    };
  }

  /** Feeds offsets one tick at a time and returns the signal after the last one. */
  function run(offsets: number[], start = 0): number {
    const hidden = signal(start);
    const traveled = signal(0);
    let previous = offsets[0] ?? 0;
    for (const offset of offsets.slice(1)) {
      scrollChromeStep(
        hidden as unknown as SharedValue<number>,
        traveled as unknown as SharedValue<number>,
        offset,
        offset - previous,
      );
      previous = offset;
    }
    return hidden.get();
  }

  it("hides after twelve points of downward travel", () => {
    expect(run([100, 106, 112])).toBe(0);
    expect(run([100, 106, 113])).toBe(1);
  });

  it("reveals after twelve points of upward travel", () => {
    expect(run([500, 494, 488], 1)).toBe(1);
    expect(run([500, 494, 487], 1)).toBe(0);
  });

  // Regression: any upward delta used to reveal the bar, so a momentum scroll's jitter flipped
  // the native bar back and forth mid-animation.
  it("ignores small reversals in a downward scroll", () => {
    expect(run([100, 120, 118, 140, 139, 160], 0)).toBe(1);
  });

  it("always shows the bar at the top", () => {
    expect(run([40, 0], 1)).toBe(0);
  });
});
