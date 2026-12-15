import { useEffect, useRef, useState } from "react";
import type { RefCallback } from "react";

import type { StillFrame } from "./still-frame.types";

/**
 * First-frame still for an animated image the motion policy does not let play: once the `<img>`
 * loads, its contain-fit bitmap size at devicePixelRatio goes into `frame`, the `<canvas>` renders
 * at 0×0 until then so it never flashes the 300×150 default box, and a post-commit effect draws the
 * frame. The bitmap carries the source's aspect ratio — CSS only clamps the box. Drawing is for
 * display only — no CORS read-back is needed.
 */
export function useStillFrame(
  animate: boolean,
  boxWidth: number,
  boxHeight: number = boxWidth,
): StillFrame<HTMLImageElement, HTMLCanvasElement> {
  const imgRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [frame, setFrame] = useState({ width: 0, height: 0 });
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (animate || frame.width === 0 || frame.height === 0) {
      return;
    }
    const img = imgRef.current;
    const canvas = canvasRef.current;
    if (img === null || canvas === null || img.naturalWidth === 0 || img.naturalHeight === 0) {
      return;
    }
    const ctx = canvas.getContext("2d");
    if (ctx === null) {
      return;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  }, [animate, frame]);

  const bindImage: RefCallback<HTMLImageElement> = (node) => {
    imgRef.current = node;
  };
  const bindCanvas: RefCallback<HTMLCanvasElement> = (node) => {
    canvasRef.current = node;
  };

  return {
    bindImage,
    bindCanvas,
    frame,
    failed,
    handleLoad: (): void => {
      const img = imgRef.current;
      if (img === null || img.naturalWidth === 0 || img.naturalHeight === 0) {
        return;
      }
      const dpr = globalThis.devicePixelRatio || 1;
      const fit = Math.min(boxWidth / img.naturalWidth, boxHeight / img.naturalHeight);
      setFrame({
        width: Math.round(img.naturalWidth * fit * dpr),
        height: Math.round(img.naturalHeight * fit * dpr),
      });
    },
    handleError: (): void => {
      setFailed(true);
    },
  };
}
