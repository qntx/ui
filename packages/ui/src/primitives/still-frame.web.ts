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
function computeFrame(
  img: HTMLImageElement,
  boxWidth: number,
  boxHeight: number,
): { readonly width: number; readonly height: number } | undefined {
  if (img.naturalWidth === 0 || img.naturalHeight === 0) {
    return undefined;
  }
  const dpr = globalThis.devicePixelRatio || 1;
  const targetW = Number.isFinite(boxWidth) && boxWidth > 0 ? boxWidth : img.naturalWidth;
  const targetH = Number.isFinite(boxHeight) && boxHeight > 0 ? boxHeight : img.naturalHeight;
  const fit = Math.min(targetW / img.naturalWidth, targetH / img.naturalHeight);
  return {
    width: Math.max(1, Math.round(img.naturalWidth * fit * dpr)),
    height: Math.max(1, Math.round(img.naturalHeight * fit * dpr)),
  };
}

export function useStillFrame(
  animate: boolean,
  boxWidth: number,
  boxHeight: number = boxWidth,
): StillFrame<HTMLImageElement, HTMLCanvasElement> {
  const imgRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const loadedRef = useRef(false);
  const [frame, setFrame] = useState({ width: 0, height: 0 });
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!loadedRef.current) {
      return;
    }
    const img = imgRef.current;
    if (img === null) {
      return;
    }
    const next = computeFrame(img, boxWidth, boxHeight);
    if (next === undefined) {
      return;
    }
    setFrame((prev) => (prev.width === next.width && prev.height === next.height ? prev : next));
  }, [boxWidth, boxHeight]);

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
      if (img === null) {
        return;
      }
      const next = computeFrame(img, boxWidth, boxHeight);
      if (next === undefined) {
        return;
      }
      loadedRef.current = true;
      setFrame((prev) => (prev.width === next.width && prev.height === next.height ? prev : next));
    },
    handleError: (): void => {
      setFailed(true);
    },
  };
}
