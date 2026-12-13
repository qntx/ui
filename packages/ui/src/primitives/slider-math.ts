// Pure slider math shared by the native gesture worklets (the "worklet" directives make each
// function dual-mode: callable on the UI thread and from plain JS/tests).

export function clamp(value: number, min: number, max: number): number {
  "worklet";
  return Math.min(Math.max(value, min), max);
}

export function snapToStep(value: number, min: number, max: number, step: number): number {
  "worklet";
  const snapped = Math.round((value - min) / step) * step + min;
  return Number(clamp(snapped, min, max).toFixed(6));
}

/**
 * Touch x (px, measured from the track's left edge) → value: fraction along the measured track,
 * mirrored under RTL so value grows right-to-left, snapped to `step` and clamped.
 */
export function valueFromPosition(
  x: number,
  trackWidth: number,
  min: number,
  max: number,
  step: number,
  rtl: boolean,
): number {
  "worklet";
  if (trackWidth <= 0) {
    return min;
  }
  const fraction = clamp(x, 0, trackWidth) / trackWidth;
  const directed = rtl ? 1 - fraction : fraction;
  return snapToStep(min + directed * (max - min), min, max, step);
}

/** Value → thumb-center x (px) along the track, mirrored under RTL. */
export function positionFromValue(
  value: number,
  min: number,
  max: number,
  trackWidth: number,
  rtl: boolean,
): number {
  "worklet";
  if (max <= min || trackWidth <= 0) {
    return 0;
  }
  const fraction = clamp((value - min) / (max - min), 0, 1);
  const directed = rtl ? 1 - fraction : fraction;
  return directed * trackWidth;
}

/** Accessibility increment/decrement size: `step`, or 5% of the range when step is absent. */
export function accessibilityStep(min: number, max: number, step: number | undefined): number {
  "worklet";
  return step ?? (max - min) * 0.05;
}
