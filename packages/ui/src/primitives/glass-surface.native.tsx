import { BlurView } from "expo-blur";
import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import type { ReactElement } from "react";
import { Platform, View } from "react-native";
import { useResolveClassNames, useUniwind, withUniwind } from "uniwind";

import { useCn } from "../provider/ui-hooks";
import { nativeScheme } from "../theme";
import { withAlpha } from "./alpha";
import { useBlurTarget } from "./blur-target-context";
import { asBlurViewTarget } from "./blur-target.utils";
import type { GlassSurfaceProps } from "./glass-surface.types";

const UniGlassView = withUniwind(GlassView);
const UniBlurView = withUniwind(BlurView);

/**
 * Floating glass surface (ADR-029): Liquid Glass on iOS 26, a chrome-material blur on older iOS,
 * the shared Dimezis spec on Android 31+ — blur intensity 50 over the screen's `BlurTarget`, a
 * glass tint at 60% and the top highlight — and a solid raised surface with a hairline border where
 * no valid target exists (inside the sampled content, below API 31, inside a Modal window). Never
 * animate opacity on the glass path.
 */
export function GlassSurface({
  className,
  interactive,
  blurTarget,
  blur,
  testID,
  children,
}: GlassSurfaceProps): ReactElement {
  const cn = useCn();
  const theme = nativeScheme(useUniwind().theme);
  const dark = theme !== "light";
  const glass = useResolveClassNames("bg-glass").backgroundColor;
  // The Android glass spec: the 1dp top highlight that catches light on the tinted blur.
  const glassHighlight = useResolveClassNames("bg-glass-highlight").backgroundColor;
  const contextTarget = useBlurTarget();
  if (isLiquidGlassAvailable()) {
    return (
      <UniGlassView
        glassEffectStyle="regular"
        isInteractive={interactive ?? false}
        className={cn(className)}
        testID={testID}
      >
        {children}
      </UniGlassView>
    );
  }
  if (Platform.OS === "ios") {
    return (
      <View className={cn("overflow-hidden", className)} testID={testID}>
        <UniBlurView
          tint={theme === "light" ? "systemChromeMaterialLight" : "systemChromeMaterialDark"}
          className="absolute inset-0"
        />
        {children}
      </View>
    );
  }
  const target = blurTarget ?? contextTarget;
  const blurred =
    blur !== false && target !== undefined && Platform.OS === "android" && Platform.Version >= 31;
  const tinted = blurred || (blur === false && Platform.OS === "android");
  return (
    <View
      className={cn(
        "shadow-popover overflow-hidden",
        tinted ? undefined : "border-line border",
        className,
      )}
      testID={testID}
    >
      {tinted ? (
        <>
          {blurred ? (
            <UniBlurView
              tint={dark ? "dark" : "light"}
              intensity={50}
              blurMethod="dimezisBlurView"
              blurTarget={asBlurViewTarget(target)}
              className="absolute inset-0"
            />
          ) : null}
          <View className="absolute inset-0" style={{ backgroundColor: withAlpha(glass, 0.6) }} />
          <View
            className="absolute inset-x-0 top-0"
            style={{ height: 1, backgroundColor: glassHighlight }}
          />
        </>
      ) : (
        <View className="bg-surface-raised absolute inset-0" />
      )}
      {children}
    </View>
  );
}
