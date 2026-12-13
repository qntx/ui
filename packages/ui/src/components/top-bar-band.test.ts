import { describe, expect, it } from "vite-plus/test";

import { topBarBandLift } from "./top-bar-band";

const H = 60;
const BAND = 120;
const ROW_TOP = 54;
// The kept height the native bar passes: the safe-area top plus the 16pt fade tail.
const KEEP = ROW_TOP + 16;

describe("topBarBandLift", () => {
  it("lifts fully off while the list rests at its top", () => {
    expect(topBarBandLift(0, 0, H, BAND, KEEP)).toBe(BAND);
    expect(topBarBandLift(0, -20, H, BAND, KEEP)).toBe(BAND);
  });

  it("settles into place once content scrolls under the band", () => {
    expect(topBarBandLift(0, BAND / 2, H, BAND, KEEP)).toBe(BAND / 2);
    expect(topBarBandLift(0, BAND, H, BAND, KEEP)).toBe(0);
    expect(topBarBandLift(0, BAND * 2, H, BAND, KEEP)).toBe(0);
  });

  it("keeps the status-bar band once the row is hidden and content is underneath", () => {
    expect(topBarBandLift(H, BAND * 2, H, BAND, KEEP)).toBe(BAND - (ROW_TOP + 16));
    expect(topBarBandLift(H / 2, BAND * 2, H, BAND, KEEP)).toBe((BAND - KEEP) / 2);
  });

  it("lifts the whole band for a hidden row once the list rests at its top", () => {
    expect(topBarBandLift(H, 0, H, BAND, KEEP)).toBe(BAND);
  });

  it("stays in place for a shown row with content underneath", () => {
    expect(topBarBandLift(0, BAND * 2, H, BAND, KEEP)).toBe(0);
  });

  it("uses the stronger of the rest and collapse lifts", () => {
    expect(topBarBandLift(H / 2, 0, H, BAND, KEEP)).toBe(BAND);
    expect(topBarBandLift(H / 4, BAND / 2, H, BAND, KEEP)).toBe(BAND / 2);
  });
});
