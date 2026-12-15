// RN only cancels a press when the finger leaves the bounds plus the retention offset, so a
// swipe across a full-width target still fires onPress. Distances past the tap slop are a
// swipe, not a tap.
const TAP_SLOP = 10;

/**
 * Whether a press that went down at `down` released at (`x`, `y`) — window coordinates — moved past
 * the tap slop.
 */
export function movedPastTapSlop(
  down: { readonly x: number; readonly y: number },
  x: number,
  y: number,
): boolean {
  const dx = x - down.x;
  const dy = y - down.y;
  return dx * dx + dy * dy > TAP_SLOP * TAP_SLOP;
}
