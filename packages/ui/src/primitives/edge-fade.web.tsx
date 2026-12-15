import type { ReactElement } from "react";

import { useCn } from "../provider/ui-hooks";
import type { EdgeFadeProps } from "./edge-fade.types";

/**
 * A 24px base-coloured fade on one edge of a horizontal scroller, so a row cut by the viewport
 * melts into the surface instead of slicing a tile. The edge is logical: the box sits on
 * `start-0`/`end-0` and mirrors under `rtl:`, which flips its gradient with it.
 */
export function EdgeFade({ edge, testID }: EdgeFadeProps): ReactElement {
  const cn = useCn();
  return (
    <div
      aria-hidden
      className={cn(
        "mv pointer-events-none absolute inset-y-0 w-6",
        edge === "end" ? "end-0" : "start-0",
        "rtl:-scale-x-100",
      )}
      data-testid={testID}
      style={{
        background:
          edge === "end"
            ? "linear-gradient(to right, transparent, var(--color-base))"
            : "linear-gradient(to left, transparent, var(--color-base))",
      }}
    />
  );
}
