import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useState } from "react";
import type { ReactElement } from "react";
import { Platform, View as RNView } from "react-native";
import type { SharedValue } from "react-native-reanimated";
import Animated, {
  ReduceMotion,
  interpolate,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useUniwind, withUniwind } from "uniwind";

import { motion, sizes } from "@qntx/ui-tokens";

import { useTokenColor } from "../hooks/token-color";
import { useReducedTransparency } from "../hooks/use-reduced-transparency";
import { useScreenReaderEnabled } from "../hooks/use-screen-reader-enabled";
import { withAlpha } from "../primitives/alpha";
import { BlurTarget, BlurTargetProvider } from "../primitives/blur-target";
import type { ListScrollEndDragEvent } from "../primitives/list.types";
import { ProgressiveBlur } from "../primitives/progressive-blur";
import { View } from "../primitives/view";
import { ScrollDefaultsContext } from "../scroll/scroll-context";
import { topBarBandLift } from "./top-bar-band";
import { nextTopBarHidden, topBarSnapTarget } from "./top-bar-collapse";
import { TOP_BAR_GAP, useTopBarGeometry } from "./top-bar-geometry";
import { TopBarRow } from "./top-bar-row";
import { TopBarScrollContext } from "./top-bar-scroll";
import type { TopBarScreenProps } from "./top-bar.types";

const UniAnimatedView = withUniwind(Animated.View);

type TopBarCollapse = {
  readonly scrollOffset: SharedValue<number>;
  readonly hidden: SharedValue<number>;
  readonly height: SharedValue<number>;
  readonly onScrollBeginDrag: () => void;
  readonly onMomentumScrollBegin: () => void;
  readonly onScrollEndDrag: (event: ListScrollEndDragEvent) => void;
  readonly onMomentumScrollEnd: () => void;
};

/**
 * The scroll-driven collapse behind `TopBarScreen`; disabled bars pin `hidden` to zero. `hidden`
 * accumulates gesture deltas clamped to the collapse height and the positive offset so the top of
 * the content always shows the bar; non-gesture offset changes only clamp, never accumulate.
 * Settled scrolls snap fully shown or fully hidden; a screen reader pins `hidden` to 0.
 */
function useTopBarCollapse(
  height: number,
  enabled: boolean,
  offset?: SharedValue<number>,
): TopBarCollapse {
  const ownScrollOffset = useSharedValue(0);
  const scrollOffset = offset ?? ownScrollOffset;
  const hidden = useSharedValue(0);
  const collapseHeight = useSharedValue(height);
  const collapseEnabled = useSharedValue(enabled);
  const screenReaderEnabled = useScreenReaderEnabled();
  const screenReaderOn = useSharedValue(screenReaderEnabled);
  const userScrolling = useSharedValue(false);

  useEffect(() => {
    collapseHeight.set(height);
  }, [collapseHeight, height]);
  useEffect(() => {
    collapseEnabled.set(enabled);
    if (!enabled) {
      hidden.set(0);
    }
  }, [collapseEnabled, enabled, hidden]);
  useEffect(() => {
    screenReaderOn.set(screenReaderEnabled);
    if (screenReaderEnabled) {
      hidden.set(0);
    }
  }, [hidden, screenReaderEnabled, screenReaderOn]);

  useAnimatedReaction(
    () => scrollOffset.get(),
    (current, previous) => {
      if (!collapseEnabled.get() || screenReaderOn.get()) {
        hidden.set(0);
        return;
      }
      hidden.set(
        nextTopBarHidden(
          hidden.get(),
          current - (previous ?? current),
          current,
          collapseHeight.get(),
          userScrolling.get(),
        ),
      );
    },
  );

  const snap = (): void => {
    hidden.set(
      withTiming(
        !collapseEnabled.get() || screenReaderOn.get()
          ? 0
          : topBarSnapTarget(hidden.get(), scrollOffset.get(), collapseHeight.get()),
        { duration: motion.duration.base, reduceMotion: ReduceMotion.System },
      ),
    );
  };

  return {
    scrollOffset,
    hidden,
    height: collapseHeight,
    onScrollBeginDrag: () => {
      if (enabled) {
        userScrolling.set(true);
      }
    },
    onMomentumScrollBegin: () => {
      if (enabled) {
        userScrolling.set(true);
      }
    },
    onScrollEndDrag: (event) => {
      if (!enabled) {
        return;
      }
      if ((event.nativeEvent.velocity?.y ?? 0) === 0) {
        userScrolling.set(false);
        snap();
      }
    },
    onMomentumScrollEnd: () => {
      if (!enabled) {
        return;
      }
      userScrolling.set(false);
      snap();
    },
  };
}

/** The tail under the bar the material fades out over — it lifts off with the band. */
const FADE_TAIL = 16;
/**
 * How far the bar drifts up while hiding, as a share of the hide distance: about 11pt for the 44pt
 * row (Threads drifts about 12pt; some apps fade in place).
 */
const ROW_DRIFT = 0.25;
/** The bar is fully transparent once this share of the hide distance is covered. */
const ROW_FADE_END = 0.5;
/** Canvas tint gradient's top alpha (fades to 0 over the band). */
const TINT_TOP = { light: 0.18, dark: 0.28 };
/**
 * IOS: four stacked layers, weakest at the bottom — calibrated against Instagram's feed header over
 * a high-detail photo: this keeps content under the clock softened but recognizable, where the
 * heavier [4,8,14,22] already flattens detail back to the spike's level.
 */
const BLUR_LAYERS_IOS = [3, 6, 10, 16] as const;
/**
 * Android keeps two layers: every Dimezis layer re-samples the BlurTarget per frame, and the
 * four-layer set measured +7.0pp janky / +30.9% p90 over main on API 37 — over the +3.5pp / +12%
 * budget. Two layers ([4,12]) measured within budget (-2.6pp janky, -25% p90).
 */
const BLUR_LAYERS_ANDROID = [4, 12] as const;

/**
 * One top bar for every native screen: the content fills the screen inside the blur target while
 * the bar row, its optional accessory row and their progressive material overlay it. The bar owns
 * no page background; screens keep their surface classes inside the children they render. The row
 * does not slide under the status bar: as in Threads it fades out in place over the first half of
 * the hide distance while drifting up about 11pt, so no clip edge ever cuts the buttons; once
 * mostly hidden it stops taking touches.
 */
export function TopBarScreen({
  leading,
  title,
  subtitle,
  trailing,
  accessory,
  onBack,
  collapse = false,
  testID,
  underBar,
  scrollOffset: scrollOffsetOverride,
  materialVisibility,
  overlay,
  children,
}: TopBarScreenProps): ReactElement {
  const { theme } = useUniwind();
  const reducedTransparency = useReducedTransparency();
  const glass = useTokenColor("bg-glass");
  const base = useTokenColor("bg-base");
  const { rowTop, rowBottom } = useTopBarGeometry();
  const [accessoryHeight, setAccessoryHeight] = useState(0);
  const measuredAccessoryHeight = accessory === undefined ? 0 : accessoryHeight;
  const collapseHeight = sizes.nativeHeader + measuredAccessoryHeight;
  const collapseState = useTopBarCollapse(collapseHeight, collapse, scrollOffsetOverride);
  const { height: collapseHeightValue, scrollOffset, hidden, ...handlers } = collapseState;
  const contentPaddingTop = rowBottom + measuredAccessoryHeight + TOP_BAR_GAP;
  const band = rowBottom + measuredAccessoryHeight + FADE_TAIL;
  const driver = underBar ?? scrollOffset;

  const translate = useAnimatedStyle(() => ({
    opacity: materialVisibility?.get() ?? 1,
    transform: [
      {
        translateY: -topBarBandLift(
          hidden.get(),
          driver.get(),
          collapseHeightValue.get(),
          band,
          rowTop + FADE_TAIL,
        ),
      },
    ],
  }));
  const barStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -hidden.get() * ROW_DRIFT }],
    opacity: interpolate(
      hidden.get(),
      [0, collapseHeightValue.get() * ROW_FADE_END],
      [1, 0],
      "clamp",
    ),
  }));
  const [chromeState, setChromeState] = useState(0);
  useAnimatedReaction(
    () => {
      const heightNow = collapseHeightValue.get();
      const gone = collapse && hidden.get() >= heightNow;
      const untouchable = hidden.get() >= heightNow * ROW_FADE_END;
      return (gone ? 2 : 0) + (untouchable ? 1 : 0);
    },
    (state, previous) => {
      if (state !== previous) {
        scheduleOnRN(setChromeState, state);
      }
    },
  );

  const androidBlur = Platform.OS === "android" && Platform.Version >= 31;
  const blurred = !reducedTransparency && (Platform.OS === "ios" || androidBlur);
  const solid = accessory === undefined ? 0 : rowBottom;

  const chromeGone = chromeState >= 2;
  const chromeUntouchable = chromeState % 2 === 1;

  const defaults = {
    scrollOffset,
    contentInsetAdjustmentBehavior: "never" as const,
    contentPaddingTop,
    progressViewOffset: contentPaddingTop,
    ...handlers,
  };

  return (
    <View className="flex-1 overflow-hidden" testID={testID}>
      <TopBarScrollContext value={{ hidden, scrollOffset, contentPaddingTop }}>
        <ScrollDefaultsContext value={defaults}>
          <BlurTargetProvider>
            <BlurTarget className="flex-1">{children}</BlurTarget>
            {overlay}
            <UniAnimatedView
              className="absolute inset-x-0 top-0"
              style={[{ height: band }, translate]}
              pointerEvents="none"
            >
              {blurred ? (
                <ProgressiveBlur
                  height={band}
                  solid={solid}
                  layers={Platform.OS === "ios" ? BLUR_LAYERS_IOS : BLUR_LAYERS_ANDROID}
                  tintColor={glass}
                  tintFrom={theme === "light" ? TINT_TOP.light : TINT_TOP.dark}
                  dark={theme !== "light"}
                />
              ) : (
                <>
                  <RNView className="bg-base" style={{ height: band - FADE_TAIL }} />
                  <LinearGradient
                    colors={[base, withAlpha(base, 0)]}
                    style={{
                      position: "absolute",
                      right: 0,
                      bottom: 0,
                      left: 0,
                      height: FADE_TAIL,
                    }}
                    pointerEvents="none"
                  />
                </>
              )}
            </UniAnimatedView>
            <RNView
              className="z-header absolute inset-x-0"
              style={{ top: rowTop }}
              pointerEvents="box-none"
              testID={testID === undefined ? "top-bar" : `${testID}-bar`}
            >
              <UniAnimatedView
                style={barStyle}
                pointerEvents={chromeUntouchable ? "none" : "box-none"}
                {...(Platform.OS === "ios"
                  ? { accessibilityElementsHidden: chromeGone }
                  : {
                      importantForAccessibility: chromeGone
                        ? ("no-hide-descendants" as const)
                        : ("auto" as const),
                    })}
              >
                <TopBarRow
                  leading={leading}
                  title={title}
                  subtitle={subtitle}
                  trailing={trailing}
                  onBack={onBack}
                />
                {accessory === undefined ? undefined : (
                  <RNView
                    onLayout={(event) => {
                      setAccessoryHeight(event.nativeEvent.layout.height);
                    }}
                  >
                    {accessory}
                  </RNView>
                )}
              </UniAnimatedView>
            </RNView>
          </BlurTargetProvider>
        </ScrollDefaultsContext>
      </TopBarScrollContext>
    </View>
  );
}
