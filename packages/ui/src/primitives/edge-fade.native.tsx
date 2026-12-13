import { LinearGradient } from "expo-linear-gradient";
import type { ReactElement } from "react";
import { I18nManager } from "react-native";

import { useTokenColor } from "../hooks/token-color";
import { withAlpha } from "./alpha";
import type { EdgeFadeProps } from "./edge-fade.types";

const WIDTH = 24;

/**
 * A 24pt base-coloured fade on one edge of a horizontal scroller, so a row cut by the screen melts
 * into the surface instead of slicing a tile. `edge` is logical: `end` is the right side in LTR and
 * the left in RTL, so the physical gradient mirrors with the layout direction.
 */
export function EdgeFade({ edge, testID }: EdgeFadeProps): ReactElement {
  const base = useTokenColor("bg-base");
  const atRight = (edge === "end") !== I18nManager.isRTL;
  const clear = withAlpha(base, 0);
  return (
    <LinearGradient
      colors={atRight ? [clear, base] : [base, clear]}
      end={{ x: 1, y: 0.5 }}
      pointerEvents="none"
      start={{ x: 0, y: 0.5 }}
      style={{
        position: "absolute",
        top: 0,
        bottom: 0,
        width: WIDTH,
        [atRight ? "right" : "left"]: 0,
      }}
      testID={testID}
    />
  );
}
