import RNMaskedView from "@react-native-masked-view/masked-view";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import type { ComponentType, ReactElement, ReactNode } from "react";
import { Platform, View as RNView } from "react-native";
import type { StyleProp, ViewStyle } from "react-native";
import { withUniwind } from "uniwind";

import { useTokenColor } from "../hooks/token-color";
import { withAlpha } from "./alpha";
import { useBlurTarget } from "./blur-target-context";
import { asBlurViewTarget } from "./blur-target.utils";
import type { ProgressiveBlurProps } from "./progressive-blur.types";

const UniBlurView = withUniwind(BlurView);

// The package's .d.ts references `NativeMethods`, which React Native 0.88 removed — that leaves
// the exported class invalid as a JSX component type. Re-anchor it on the props this file passes.
type MaskedViewProps = {
  maskElement: ReactElement;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the upstream type is the broken part
const MaskedView = RNMaskedView as unknown as ComponentType<MaskedViewProps>;

/**
 * Stacked progressive blur: N masked blur layers where layer k is opaque down to `height·(N−k−1)/N`
 * and fades to transparent at `height·(N−k)/N`, so the blur literally tapers off downward instead
 * of one uniform blur fading in opacity. A single glass tint gradient sits on top for legibility.
 * On iOS the layers are `expo-blur` material views; on Android 31+ they are Dimezis views sampling
 * the screen's `BlurTarget` — below 31 (no live blur) the band degrades to a plain glass gradient.
 */
export function ProgressiveBlur({
  height,
  layers,
  tintColor,
  tintFrom = 0,
  solid = 0,
  dark,
}: ProgressiveBlurProps): ReactElement {
  const blurTarget = useBlurTarget();
  // The mask gradient only carries alpha — the scrim token keeps it off a raw literal.
  const scrim = useTokenColor("bg-scrim");
  const tintOverlay =
    tintColor === undefined ? null : (
      <LinearGradient
        colors={[withAlpha(tintColor, tintFrom), withAlpha(tintColor, 0)]}
        style={{ height }}
        pointerEvents="none"
      />
    );

  // No live blur below Android 31 — a stronger glass gradient carries the band alone.
  if (Platform.OS === "android" && Platform.Version < 31) {
    return (
      <RNView style={{ height }} pointerEvents="none">
        {tintColor === undefined ? null : (
          <LinearGradient
            colors={[withAlpha(tintColor, 0.6), withAlpha(tintColor, 0)]}
            style={{ height }}
          />
        )}
      </RNView>
    );
  }

  const tint =
    Platform.OS === "ios"
      ? dark
        ? "systemMaterialDark"
        : "systemThinMaterialLight"
      : dark
        ? "dark"
        : "light";

  const blur = (intensity: number): ReactElement => {
    if (Platform.OS === "ios") {
      return <UniBlurView tint={tint} intensity={intensity} className="flex-1" />;
    }
    // Android reaches here only on API 31+ — the tint-only path above returns for older versions.
    // A missing BlurTarget is a provider wiring bug: a silent gradient would ship a nearly
    // opaque band instead of live blur and nobody would notice until review.
    if (blurTarget === undefined) {
      throw new Error("ProgressiveBlur needs a BlurTargetProvider on Android 31+");
    }
    return (
      <UniBlurView
        tint={tint}
        intensity={intensity}
        blurMethod="dimezisBlurView"
        blurTarget={asBlurViewTarget(blurTarget)}
        className="flex-1"
      />
    );
  };

  const n = layers.length;
  const taper = Math.max(0, height - solid);
  const coverage = (portion: number): number =>
    solid === 0 ? portion : Math.min(1, (solid + taper * portion) / height);
  // The fade band overlaps the list content below it, so the whole subtree must be untouchable.
  // pointerEvents goes on the plain RN wrapper: third-party native views drop the prop on Android
  // and would claim touches meant for the content behind them.
  return (
    <RNView style={{ height }} pointerEvents="none">
      {layers.map((intensity, k) => (
        <MaskedView
          // oxlint-disable-next-line react/no-array-index-key -- the layer's position is its identity; intensities may repeat
          key={k}
          maskElement={
            <LinearGradient
              colors={[scrim, scrim, "transparent"]}
              locations={[0, coverage((n - k - 1) / n), coverage((n - k) / n)]}
              style={{ flex: 1 }}
            />
          }
          style={{ position: "absolute", top: 0, right: 0, left: 0, height }}
        >
          {blur(intensity)}
        </MaskedView>
      ))}
      {tintOverlay}
    </RNView>
  );
}
