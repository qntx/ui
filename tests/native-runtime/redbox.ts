/**
 * Error-screen detector over a decoded PNG. React Native 0.88 draws fatal LogBox chrome in rgb(243,
 * 83, 105) — `getFatalColor`/`getErrorColor` in `react-native/Libraries/LogBox/UI/LogBoxStyle.js` —
 * so a screenshot with a visible share of pixels near that red is an error screen even when the log
 * scan misses it.
 */
import type { PNG } from "pngjs";

const FATAL_RED = { r: 243, g: 83, b: 105 } as const;
const TOLERANCE = 24;
export const REDBOX_SHARE_THRESHOLD = 0.02;

export function fatalRedShare(png: PNG): number {
  let hits = 0;
  const total = png.width * png.height;
  for (let index = 0; index < total; index++) {
    const offset = index * 4;
    if (
      Math.abs(png.data[offset]! - FATAL_RED.r) <= TOLERANCE &&
      Math.abs(png.data[offset + 1]! - FATAL_RED.g) <= TOLERANCE &&
      Math.abs(png.data[offset + 2]! - FATAL_RED.b) <= TOLERANCE
    ) {
      hits++;
    }
  }
  return total === 0 ? 0 : hits / total;
}

export function isErrorScreen(png: PNG): boolean {
  return fatalRedShare(png) > REDBOX_SHARE_THRESHOLD;
}
