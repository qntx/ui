import { useState } from "react";

import type { SlotMeasure } from "./top-bar-slot.types";

export type { SlotMeasure } from "./top-bar-slot.types";

/**
 * The row's equal-width side slots: each side reports its natural content width and the wider one's
 * width applies to both, so the title centres in the bar while keeping the space between the
 * slots.
 */
export function useSideSlotWidth(): {
  readonly width: number;
  readonly reportLeading: SlotMeasure;
  readonly reportTrailing: SlotMeasure;
} {
  const [leading, setLeading] = useState(0);
  const [trailing, setTrailing] = useState(0);
  return {
    width: Math.max(leading, trailing),
    reportLeading: setLeading,
    reportTrailing: setTrailing,
  };
}
