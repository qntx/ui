import { useLayoutEffect, useRef } from "react";
import type { ReactElement } from "react";

import type { SideSlotProps } from "./top-bar-slot.types";

/** One side slot on web: a content-measuring inner row inside the shared-width outer row. */
export function SideSlot({ end, width, onMeasure, children }: SideSlotProps): ReactElement {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el !== null) {
      const measured = el.offsetWidth;
      onMeasure(measured);
    }
  });
  return (
    <div
      style={{
        minWidth: width,
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: end === true ? "flex-end" : "flex-start",
      }}
    >
      <div
        ref={ref}
        style={{
          display: "flex",
          flexShrink: 0,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: end === true ? "flex-end" : "flex-start",
          gap: 8,
        }}
      >
        {children}
      </div>
    </div>
  );
}
