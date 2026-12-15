export type SoftEdgeBandProps = {
  /** The screen/pane edge the band anchors to: that side stays opaque, the inner side fades out. */
  edge: "top" | "bottom";
  /** Length of the ramp to transparent on the inner side, in pt (native) / px (web). */
  fade: number;
  testID?: string | undefined;
};
