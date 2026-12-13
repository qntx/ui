import type { StillFrame } from "./still-frame.types";

/**
 * Native freezes animated images through the component's autoplay flag — nothing calls the canvas
 * still path here; the pair exists so the web helper keeps a shared contract.
 */
export function useStillFrame<Image, Canvas>(
  _animate: boolean,
  _boxWidth: number,
  _boxHeight: number,
): StillFrame<Image, Canvas> {
  return {
    bindImage: () => undefined,
    bindCanvas: () => undefined,
    frame: { width: 0, height: 0 },
    failed: false,
    handleLoad: () => undefined,
    handleError: () => undefined,
  };
}
