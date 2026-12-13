/**
 * How far the material band lifts off-screen: gone while the list rests at its top, in place while
 * content scrolls underneath. The collapse lift stops at `band - keep`: once the row is fully
 * hidden the status-bar part of the band (`keep` — the safe-area top plus the fade tail) stays
 * behind the clock while content is underneath, and only the list returning to its top lifts the
 * whole band. Pure worklet — it runs inside animated styles on the UI thread.
 */
export function topBarBandLift(
  hidden: number,
  offset: number,
  height: number,
  band: number,
  keep: number,
): number {
  "worklet";
  const rowGone = height === 0 ? 0 : Math.min(1, Math.max(0, hidden / height));
  const atTop = 1 - Math.min(1, Math.max(0, offset / band));
  return Math.max(rowGone * (band - keep), atTop * band);
}
