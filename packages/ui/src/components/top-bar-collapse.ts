/**
 * Collapsing top bar: the bar hides by accumulating scroll deltas into `hidden`, clamped to [0, h]
 * and never beyond `max(offset, 0)` — reaching the top always reveals the bar. Only gesture-driven
 * deltas accumulate: non-user offset changes clamp `hidden` to the offset's limit but never add to
 * it. On scroll end the value snaps fully shown or fully hidden. Both helpers are pure worklets so
 * they run inside Reanimated reactions/animations on the UI thread.
 */
export function nextTopBarHidden(
  prev: number,
  delta: number,
  offset: number,
  height: number,
  userDriven: boolean,
): number {
  "worklet";
  const limit = Math.min(height, Math.max(offset, 0));
  if (!userDriven) {
    return Math.min(prev, limit);
  }
  return Math.min(limit, Math.max(0, prev + delta));
}

export function topBarSnapTarget(hidden: number, offset: number, height: number): number {
  "worklet";
  const limit = Math.min(height, Math.max(offset, 0));
  return hidden < height / 2 ? 0 : limit;
}
