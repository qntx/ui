export type MenuSide = "top" | "bottom" | "left" | "right";
export type MenuAlign = "start" | "center" | "end";

export type MenuRect = { x: number; y: number; width: number; height: number };
export type MenuSize2d = { width: number; height: number };

export type MenuPlacementInput = {
  /** Trigger bounds in window coordinates. */
  anchor: MenuRect;
  /** Measured popup size. */
  panel: MenuSize2d;
  viewport: MenuSize2d;
  insets: { top: number; bottom: number; left: number; right: number };
  side: MenuSide;
  align: MenuAlign;
  sideOffset: number;
  coverTrigger: boolean;
  rtl: boolean;
  /** Screen-edge clamp margin — menus use the 8pt default; floating capsules clamp wider. */
  margin?: number | undefined;
};

export type MenuPlacement = {
  left: number;
  top: number;
  /** Set only when neither side fits the full panel — the popup scrolls within it. */
  maxHeight: number | undefined;
  /** The anchored corner ("top right" etc.) used as the scale animation's transform origin. */
  origin: string;
};

const MARGIN = 8;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

type Vertical = "top" | "bottom";

/**
 * Positions the popup like the web positioner: aligned to an anchor edge with a viewport margin
 * inside the safe-area insets, flipping vertically when the preferred side overflows and pinning to
 * the roomier side (scrollable) when neither fits. `left`/`right` sides fall back to `bottom`.
 */
export function placeMenu(input: MenuPlacementInput): MenuPlacement {
  const { anchor, panel, viewport, insets, sideOffset, coverTrigger, rtl } = input;
  const margin = input.margin ?? MARGIN;
  const topEdge = insets.top + margin;
  const bottomEdge = viewport.height - insets.bottom - margin;
  const leftEdge = insets.left + margin;
  const rightEdge = viewport.width - insets.right - margin;

  const align = rtl
    ? input.align === "start"
      ? "end"
      : input.align === "end"
        ? "start"
        : "center"
    : input.align;
  const rawLeft =
    align === "start"
      ? anchor.x
      : align === "end"
        ? anchor.x + anchor.width - panel.width
        : anchor.x + anchor.width / 2 - panel.width / 2;
  const left = clamp(rawLeft, leftEdge, rightEdge - panel.width);

  const preferred: Vertical = input.side === "top" ? "top" : "bottom";
  const edgeFor = (vertical: Vertical): number =>
    vertical === "bottom"
      ? coverTrigger
        ? anchor.y
        : anchor.y + anchor.height + sideOffset
      : coverTrigger
        ? anchor.y + anchor.height
        : anchor.y - sideOffset;
  const topFor = (vertical: Vertical): number =>
    vertical === "bottom" ? edgeFor("bottom") : edgeFor("top") - panel.height;
  const fits = (top: number): boolean => top >= topEdge && top + panel.height <= bottomEdge;

  let top = topFor(preferred);
  let vertical = preferred;
  let maxHeight: number | undefined;
  if (!fits(top)) {
    const flipped: Vertical = preferred === "bottom" ? "top" : "bottom";
    if (fits(topFor(flipped))) {
      top = topFor(flipped);
      vertical = flipped;
    } else {
      const roomBelow = bottomEdge - edgeFor("bottom");
      const roomAbove = edgeFor("top") - topEdge;
      if (roomBelow >= roomAbove) {
        vertical = "bottom";
        top = edgeFor("bottom");
        maxHeight = Math.max(0, roomBelow);
      } else {
        vertical = "top";
        const height = Math.min(panel.height, Math.max(0, roomAbove));
        top = edgeFor("top") - height;
        maxHeight = Math.max(0, roomAbove);
      }
    }
  }

  const anchorCenterX = anchor.x + anchor.width / 2;
  const panelCenterX = left + panel.width / 2;
  const horizontal =
    anchorCenterX > panelCenterX + 1
      ? "right"
      : anchorCenterX < panelCenterX - 1
        ? "left"
        : "center";
  return {
    left,
    top,
    maxHeight,
    origin: `${vertical === "bottom" ? "top" : "bottom"} ${horizontal}`,
  };
}
