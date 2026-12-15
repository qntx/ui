import { describe, expect, it } from "vite-plus/test";

import { placeMenu } from "./menu-placement";
import type { MenuPlacementInput } from "./menu-placement";

const VIEWPORT = { width: 400, height: 800 };
const NO_INSETS = { top: 0, bottom: 0, left: 0, right: 0 };
const ANCHOR = { x: 180, y: 300, width: 40, height: 36 };
const PANEL = { width: 300, height: 200 };

function input(overrides: Partial<MenuPlacementInput> = {}): MenuPlacementInput {
  return {
    anchor: ANCHOR,
    panel: PANEL,
    viewport: VIEWPORT,
    insets: NO_INSETS,
    side: "bottom",
    align: "center",
    sideOffset: 0,
    coverTrigger: false,
    rtl: false,
    ...overrides,
  };
}

describe("placeMenu", () => {
  it("opens below the anchor, centered, when there is room", () => {
    expect(placeMenu(input())).toStrictEqual({
      left: 50,
      top: 336,
      maxHeight: undefined,
      origin: "top center",
    });
  });

  it("flips above the anchor near the viewport bottom", () => {
    const result = placeMenu(input({ anchor: { ...ANCHOR, y: 760 } }));
    expect(result.top).toBe(560);
    expect(result.origin).toBe("bottom center");
  });

  it("covers the trigger from its top edge with coverTrigger", () => {
    const result = placeMenu(input({ coverTrigger: true }));
    expect(result.top).toBe(300);
    expect(result.origin).toBe("top center");
  });

  it("flips coverTrigger to pin the panel bottom at the anchor bottom", () => {
    const result = placeMenu(
      input({
        coverTrigger: true,
        anchor: { ...ANCHOR, y: 740 },
        panel: { ...PANEL, height: 100 },
      }),
    );
    // Below: top 740 + 100 = 840 overflows → flip → bottom edge at anchor bottom (776).
    expect(result.top).toBe(676);
    expect(result.origin).toBe("bottom center");
  });

  it("clamps an end-aligned panel at the right viewport margin", () => {
    const result = placeMenu(input({ anchor: { ...ANCHOR, x: 390 }, align: "end" }));
    // Preferred left = 430 - 300 = 130 overflows the 8px margin (right edge 392) → clamp to 92.
    expect(result.left).toBe(92);
    expect(result.origin).toBe("top right");
  });

  it("honours a wider clamp margin", () => {
    const result = placeMenu(input({ anchor: { ...ANCHOR, x: 390 }, align: "end", margin: 12 }));
    // Right edge 400 - 12 = 388 → clamp to 88 instead of the default-margin 92.
    expect(result.left).toBe(88);
  });

  it("swaps start and end under rtl", () => {
    const narrow = { width: 100, height: 200 };
    const ltr = placeMenu(input({ align: "start", panel: narrow }));
    const rtl = placeMenu(input({ align: "start", panel: narrow, rtl: true }));
    expect(ltr.left).toBe(180);
    expect(rtl.left).toBe(120);
  });

  it("pins to the roomier side with maxHeight when the panel fits neither", () => {
    const tall = { width: 300, height: 700 };
    const below = placeMenu(input({ panel: tall, anchor: { ...ANCHOR, y: 300 } }));
    // Room below = 792 - 336 = 456, above = 300 - 8 = 292 → pin below, scrollable.
    expect(below.top).toBe(336);
    expect(below.maxHeight).toBe(456);
    const above = placeMenu(input({ panel: tall, anchor: { ...ANCHOR, y: 500 } }));
    // Room below = 792 - 536 = 256, above = 500 - 8 = 492 → pin above.
    expect(above.top).toBe(8);
    expect(above.maxHeight).toBe(492);
  });

  it("keeps the viewport margin inside safe-area insets", () => {
    const result = placeMenu(
      input({ insets: { top: 50, bottom: 0, left: 0, right: 0 }, anchor: { ...ANCHOR, y: 40 } }),
    );
    // Below overflows? top = 76 + 200 = 276 fits fine actually — check top margin instead:
    // flip scenario: prefer top side → edge 40 - 200 = -160 < 58 → flip below.
    expect(result.top).toBe(76);
    const topPlaced = placeMenu(
      input({
        insets: { top: 50, bottom: 0, left: 0, right: 0 },
        side: "top",
        anchor: { ...ANCHOR, y: 100 },
      }),
    );
    // Top: 100 - 200 = -100 < 58 → flip below at 136.
    expect(topPlaced.top).toBe(136);
  });
});
