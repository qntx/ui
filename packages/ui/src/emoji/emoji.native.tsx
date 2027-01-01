import { Image as ExpoImage } from "expo-image";
import { useId, useRef, useState } from "react";
import type { ReactElement } from "react";
import { View as RNView } from "react-native";
import type { GestureResponderEvent } from "react-native";
import { withUniwind } from "uniwind";

import { bundledEmoji } from "@qntx/ui-emoji";

import { Text } from "../primitives/text";
import { useCn } from "../provider/ui-hooks";
import { resolveEmojiVisual } from "./emoji-resolve";
import { EMOJI_BOX_CLASS, EMOJI_TEXT_CLASS } from "./emoji-size";
import { safeEmojiUrl } from "./emoji-url";
import type { EmojiProps } from "./emoji.types";
import { useAnimated } from "./use-animated";
import { useEmojiAssets } from "./use-emoji-assets";
import { useEmojiResolution } from "./use-emoji-resolution";

const UniImage = withUniwind(ExpoImage);
const NATIVE_REPLAY_SLOP_PX = 8;

/** Renders a Unicode emoji via injected or bundled art, falling back cleanly to the system glyph. */
export function Emoji({
  glyph,
  alt,
  size = "md",
  animate = false,
  decorative = false,
  className,
  testID,
}: EmojiProps): ReactElement {
  const cn = useCn();
  const instanceId = useId();
  const assets = useEmojiAssets();
  const resolution = useEmojiResolution(glyph);
  const slotId = `${resolution?.type === "animated" ? resolution.key : glyph}:${instanceId}`;
  const durationMs = resolution?.type === "animated" ? resolution.animated.durationMs : undefined;
  const bundled =
    resolution !== undefined && resolution.type !== "system" ? bundledEmoji(resolution) : undefined;
  const animatedCandidate =
    resolution?.type === "animated" && assets !== undefined
      ? safeEmojiUrl(assets.animated(resolution.animated.sha256))
      : undefined;
  const [failedAnimSrc, setFailedAnimSrc] = useState<string | undefined>(undefined);
  const [failedStillSrc, setFailedStillSrc] = useState<string | undefined>(undefined);
  const [replayNonce, setReplayNonce] = useState(0);
  const touchStartRef = useRef<{ readonly x: number; readonly y: number } | undefined>(undefined);
  const touchCancelledRef = useRef(false);
  const canAnimate =
    animate && animatedCandidate !== undefined && failedAnimSrc !== animatedCandidate;
  const { playing, generation, notifyLoaded } = useAnimated(slotId, canAnimate, {
    durationMs,
    replayNonce,
  });
  const canReplay = canAnimate && !decorative;
  const replay = (): void => {
    setReplayNonce((n) => n + 1);
  };
  const handleTouchStart = (event?: GestureResponderEvent): void => {
    const pageX = event?.nativeEvent?.pageX;
    const pageY = event?.nativeEvent?.pageY;
    touchCancelledRef.current = false;
    touchStartRef.current =
      typeof pageX === "number" &&
      typeof pageY === "number" &&
      Number.isFinite(pageX) &&
      Number.isFinite(pageY)
        ? { x: pageX, y: pageY }
        : undefined;
  };
  const handleTouchCancel = (): void => {
    touchStartRef.current = undefined;
    touchCancelledRef.current = true;
  };
  const handleTouchEnd = (event?: GestureResponderEvent): void => {
    const start = touchStartRef.current;
    const cancelled = touchCancelledRef.current;
    touchStartRef.current = undefined;
    touchCancelledRef.current = false;
    if (cancelled) {
      return;
    }
    const pageX = event?.nativeEvent?.pageX;
    const pageY = event?.nativeEvent?.pageY;
    if (
      start !== undefined &&
      typeof pageX === "number" &&
      typeof pageY === "number" &&
      Number.isFinite(pageX) &&
      Number.isFinite(pageY)
    ) {
      const dx = pageX - start.x;
      const dy = pageY - start.y;
      if (dx * dx + dy * dy > NATIVE_REPLAY_SLOP_PX * NATIVE_REPLAY_SLOP_PX) {
        return;
      }
    }
    replay();
  };
  const wrapReplay = (node: ReactElement): ReactElement =>
    canReplay ? (
      <RNView
        collapsable={false}
        onTouchStart={handleTouchStart}
        onTouchCancel={handleTouchCancel}
        onTouchEnd={handleTouchEnd}
      >
        {node}
      </RNView>
    ) : (
      node
    );

  const label = alt ?? glyph;
  const visual = resolveEmojiVisual(glyph, resolution, assets, playing, bundled);
  const failed =
    visual.kind === "image" && (failedAnimSrc === visual.src || failedStillSrc === visual.src);

  if (visual.kind === "image" && !failed) {
    return wrapReplay(
      <UniImage
        key={visual.animated ? `anim-${generation}` : "still"}
        source={{ uri: visual.src }}
        contentFit="contain"
        cachePolicy="memory-disk"
        autoplay={visual.animated}
        alt={decorative ? "" : label}
        accessibilityElementsHidden={decorative}
        importantForAccessibility={decorative ? "no" : "auto"}
        {...(decorative ? {} : { accessibilityLabel: label })}
        {...(testID === undefined ? {} : { testID })}
        {...(visual.animated
          ? {
              onLoad: () => {
                notifyLoaded(generation);
              },
            }
          : {})}
        onError={() => {
          if (visual.animated) {
            setFailedAnimSrc(visual.src);
          } else {
            setFailedStillSrc(visual.src);
          }
        }}
        className={cn(EMOJI_BOX_CLASS[size], className)}
      />,
    );
  }

  if (visual.kind === "bundled") {
    return wrapReplay(
      <UniImage
        source={visual.assetId}
        contentFit="contain"
        autoplay={false}
        alt={decorative ? "" : label}
        accessibilityElementsHidden={decorative}
        importantForAccessibility={decorative ? "no" : "auto"}
        {...(decorative ? {} : { accessibilityLabel: label })}
        {...(testID === undefined ? {} : { testID })}
        className={cn(EMOJI_BOX_CLASS[size], className)}
      />,
    );
  }

  return wrapReplay(
    <Text
      accessibilityLabel={decorative ? undefined : label}
      testID={testID}
      className={cn(EMOJI_BOX_CLASS[size], EMOJI_TEXT_CLASS[size], "text-center", className)}
    >
      {glyph}
    </Text>,
  );
}
