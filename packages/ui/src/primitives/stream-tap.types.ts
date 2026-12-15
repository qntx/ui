import type { ReactNode } from "react";

export type StreamTapPoint = {
  /** Tap position in surface-local coordinates — the layer covers the whole stage. */
  x: number;
  y: number;
};

export type StreamTapProps = {
  /** Single tap — toggles pause. */
  onSingleTap: () => void;
  /** Double tap — the like gesture, carrying the tap point for the heart burst. */
  onDoubleTap: (point: StreamTapPoint) => void;
  children?: ReactNode | undefined;
  testID?: string | undefined;
};
