import { describe, expect, it } from "vite-plus/test";

import { nextTopBarHidden, topBarSnapTarget } from "./top-bar-collapse";

const H = 97;

describe("nextTopBarHidden", () => {
  it("accumulates scroll deltas clamped to [0, h]", () => {
    expect(nextTopBarHidden(0, 30, 200, H, true)).toBe(30);
    expect(nextTopBarHidden(80, 30, 200, H, true)).toBe(H);
    expect(nextTopBarHidden(30, -50, 200, H, true)).toBe(0);
  });

  it("never hides beyond the scrolled offset, so the top always reveals the bar", () => {
    expect(nextTopBarHidden(60, -10, 30, H, true)).toBe(30);
    expect(nextTopBarHidden(60, 10, 30, H, true)).toBe(30);
    expect(nextTopBarHidden(60, 10, 0, H, true)).toBe(0);
    expect(nextTopBarHidden(60, -5, -12, H, true)).toBe(0);
  });

  it("ignores non-user deltas — they clamp to the offset but never accumulate", () => {
    expect(nextTopBarHidden(35, 20, 200, H, false)).toBe(35);
    expect(nextTopBarHidden(35, -20, 200, H, false)).toBe(35);
    expect(nextTopBarHidden(60, 20, 30, H, false)).toBe(30);
    expect(nextTopBarHidden(60, 20, 0, H, false)).toBe(0);
    expect(nextTopBarHidden(60, 20, -12, H, false)).toBe(0);
  });
});

describe("topBarSnapTarget", () => {
  it("snaps to 0 below the halfway point and to h past it", () => {
    expect(topBarSnapTarget(0, 200, H)).toBe(0);
    expect(topBarSnapTarget(H / 2 - 1, 200, H)).toBe(0);
    expect(topBarSnapTarget(H / 2, 200, H)).toBe(H);
    expect(topBarSnapTarget(H, 200, H)).toBe(H);
  });

  it("clamps the hidden snap to the scrolled offset", () => {
    expect(topBarSnapTarget(H, 40, H)).toBe(40);
    expect(topBarSnapTarget(H, 0, H)).toBe(0);
    expect(topBarSnapTarget(H, -5, H)).toBe(0);
  });
});
