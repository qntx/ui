import type { ColorValue } from "../host.types";

export type ProgressiveBlurProps = {
  /** Total band height in pt. */
  height: number;
  /**
   * Per-layer blur intensities in ascent order — layer k is solid down to `height·(N−k−1)/N` and
   * fades out at `height·(N−k)/N`, so coverage and effective blur accumulate toward the top edge.
   */
  layers: ReadonlyArray<number>;
  /** Canvas color for the trailing tint gradient; `undefined` skips it. */
  tintColor?: ColorValue | undefined;
  /** Tint gradient's top alpha, fading to 0 over the band. */
  tintFrom?: number | undefined;
  /** Distance from the top kept at full coverage before the taper starts. */
  solid?: number | undefined;
  /** Dark theme — picks the dark material tint for the blur layers. */
  dark: boolean;
};
