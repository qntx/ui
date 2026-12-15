import type { ReactElement } from "react";

import type { SoftEdgeBandProps } from "./soft-edge-band.types";

/**
 * An opaque `base` band on a screen or pane edge that lets go over a `fade`-px ramp to transparent,
 * so content scrolling under it dissolves into the page instead of clipping at a hard line — under
 * the floating conversation pills, or over the timeline above the composer. The band fills its
 * parent (the caller positions and sizes the box) and never takes touches.
 */
export function SoftEdgeBand({ edge, fade, testID }: SoftEdgeBandProps): ReactElement {
  return (
    <div
      aria-hidden
      className="mv pointer-events-none size-full"
      data-testid={testID}
      style={{
        background: `linear-gradient(to ${edge === "top" ? "bottom" : "top"}, var(--color-base) calc(100% - ${String(fade)}px), transparent)`,
      }}
    />
  );
}
