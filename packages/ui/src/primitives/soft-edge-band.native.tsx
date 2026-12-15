import { LinearGradient } from "expo-linear-gradient";
import type { ReactElement } from "react";
import { View as RNView } from "react-native";

import { useTokenColor } from "../hooks/token-color";
import { withAlpha } from "./alpha";
import type { SoftEdgeBandProps } from "./soft-edge-band.types";

/**
 * An opaque `base` band on a screen or pane edge that lets go over a `fade`-pt ramp to transparent,
 * so content scrolling under it dissolves into the page instead of clipping at a hard line — the
 * flat conversation header's top edge, or the composer's bottom edge. The band fills its parent
 * (the caller positions and sizes the box) and never takes touches.
 */
export function SoftEdgeBand({ edge, fade, testID }: SoftEdgeBandProps): ReactElement {
  const base = useTokenColor("bg-base");
  const ramp = (
    <LinearGradient
      colors={edge === "top" ? [base, withAlpha(base, 0)] : [withAlpha(base, 0), base]}
      style={{ height: fade }}
    />
  );
  return (
    <RNView pointerEvents="none" style={{ flex: 1 }} testID={testID}>
      {edge === "bottom" ? ramp : undefined}
      <RNView className="bg-base" style={{ flex: 1 }} />
      {edge === "top" ? ramp : undefined}
    </RNView>
  );
}
