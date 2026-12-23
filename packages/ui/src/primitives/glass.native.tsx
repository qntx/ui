import { BlurView } from "expo-blur";
import type { ReactElement } from "react";
import { Platform } from "react-native";
import { useUniwind, withUniwind } from "uniwind";

import { useCn } from "../provider/ui-hooks";
import { nativeScheme } from "../theme";
import { asBlurViewTarget } from "./blur-target.utils";
import type { GlassProps } from "./glass.types";
import { View } from "./view";

const UniBlurView = withUniwind(BlurView);

/** Translucent blurred surface for sticky headers. */
export function Glass({ className, children, blurTarget, testID }: GlassProps): ReactElement {
  const cn = useCn();
  const theme = nativeScheme(useUniwind().theme);
  const dark = theme !== "light";
  // iOS blurs whatever is behind it via the system chrome materials, which carry their own
  // vibrancy — no glass tint on top. Android blurs the explicit `blurTarget` with Dimezis on
  // API 31+ under the translucent `bg-glass` tint; below 31, or without a target, the tint
  // alone sits on a plain view.
  const tint =
    Platform.OS === "ios"
      ? dark
        ? "systemChromeMaterialDark"
        : "systemChromeMaterialLight"
      : dark
        ? "dark"
        : "light";
  const androidBlur =
    Platform.OS === "android" && blurTarget !== undefined && Platform.Version >= 31;
  return (
    <View className={cn("overflow-hidden", className)} testID={testID}>
      {/* Absolute layer so the surface sits behind the children, which keep the caller's
          layout (e.g. the header's row). */}
      {Platform.OS === "ios" ? (
        <UniBlurView tint={tint} intensity={50} className="absolute inset-0" />
      ) : androidBlur ? (
        <UniBlurView
          tint={tint}
          intensity={50}
          blurMethod="dimezisBlurView"
          blurTarget={asBlurViewTarget(blurTarget)}
          className="bg-glass absolute inset-0"
        />
      ) : (
        <View className="bg-glass absolute inset-0" />
      )}
      {children}
    </View>
  );
}
