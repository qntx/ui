import { describe, expect, it } from "vite-plus/test";

import {
  accessibilityStep,
  clamp,
  positionFromValue,
  snapToStep,
  valueFromPosition,
} from "./slider-math";

describe("slider-math", () => {
  it("snapToStep snaps to the nearest step and clamps to the range", () => {
    expect(snapToStep(52.4, 0, 100, 1)).toBe(52);
    expect(snapToStep(52.6, 0, 100, 1)).toBe(53);
    expect(snapToStep(-5, 0, 100, 1)).toBe(0);
    expect(snapToStep(105, 0, 100, 1)).toBe(100);
    expect(snapToStep(0.26, 0, 1, 0.1)).toBeCloseTo(0.3, 6);
  });

  it("valueFromPosition maps x to a snapped value, clamped at the edges", () => {
    expect(valueFromPosition(0, 200, 0, 100, 1, false)).toBe(0);
    expect(valueFromPosition(100, 200, 0, 100, 1, false)).toBe(50);
    expect(valueFromPosition(200, 200, 0, 100, 1, false)).toBe(100);
    expect(valueFromPosition(-20, 200, 0, 100, 1, false)).toBe(0);
    expect(valueFromPosition(240, 200, 0, 100, 1, false)).toBe(100);
  });

  it("valueFromPosition mirrors under RTL", () => {
    expect(valueFromPosition(0, 200, 0, 100, 1, true)).toBe(100);
    expect(valueFromPosition(100, 200, 0, 100, 1, true)).toBe(50);
    expect(valueFromPosition(200, 200, 0, 100, 1, true)).toBe(0);
  });

  it("valueFromPosition returns min before the track is measured", () => {
    expect(valueFromPosition(50, 0, 20, 100, 1, false)).toBe(20);
  });

  it("positionFromValue maps value to a thumb x, mirrored under RTL", () => {
    expect(positionFromValue(0, 0, 100, 200, false)).toBe(0);
    expect(positionFromValue(50, 0, 100, 200, false)).toBe(100);
    expect(positionFromValue(100, 0, 100, 200, false)).toBe(200);
    expect(positionFromValue(50, 0, 100, 200, true)).toBe(100);
    expect(positionFromValue(0, 0, 100, 200, true)).toBe(200);
    expect(positionFromValue(100, 0, 100, 200, true)).toBe(0);
    expect(positionFromValue(150, 0, 100, 200, false)).toBe(200);
  });

  it("positionFromValue is 0 for an empty range or unmeasured track", () => {
    expect(positionFromValue(5, 10, 10, 200, false)).toBe(0);
    expect(positionFromValue(5, 0, 100, 0, false)).toBe(0);
  });

  it("accessibilityStep is the step, or 5% of the range when step is absent", () => {
    expect(accessibilityStep(0, 100, 2)).toBe(2);
    expect(accessibilityStep(0, 100, undefined)).toBe(5);
    expect(accessibilityStep(0, 120, undefined)).toBe(6);
  });

  it("clamp bounds a value", () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-1, 0, 10)).toBe(0);
    expect(clamp(11, 0, 10)).toBe(10);
  });
});
