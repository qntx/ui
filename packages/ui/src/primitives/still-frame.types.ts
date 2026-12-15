import type { RefCallback } from "react";

/**
 * Still-frame state for an animated image whose motion policy forbids autoplay. `bindImage` and
 * `bindCanvas` are the callback refs for the `<img>`/`<canvas>` elements. The web side draws the
 * loaded first frame onto the canvas; native freezes the image through the component's own autoplay
 * flag, so this contract is only ever consumed by web files.
 */
export type StillFrame<Image, Canvas> = {
  bindImage: RefCallback<Image>;
  bindCanvas: RefCallback<Canvas>;
  frame: { readonly width: number; readonly height: number };
  failed: boolean;
  handleLoad: () => void;
  handleError: () => void;
};
