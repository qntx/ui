import { Image as ExpoImage } from "expo-image";
import { useId, useState } from "react";
import type { ReactElement } from "react";
import { View as RNView } from "react-native";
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
  const canAnimate =
    animate && animatedCandidate !== undefined && failedAnimSrc !== animatedCandidate;
  const playing = useAnimated(slotId, canAnimate, { durationMs, replayNonce });
  const canReplay = canAnimate && !decorative;
  const replay = (): void => {
    setReplayNonce((n) => n + 1);
  };

  const label = alt ?? glyph;
  const visual = resolveEmojiVisual(glyph, resolution, assets, playing, bundled);
  const failed =
    visual.kind === "image" && (failedAnimSrc === visual.src || failedStillSrc === visual.src);

  if (visual.kind === "image" && !failed) {
    const image = (
      <UniImage
        source={{ uri: visual.src }}
        contentFit="contain"
        cachePolicy="memory-disk"
        autoplay={visual.animated}
        alt={decorative ? "" : label}
        accessibilityElementsHidden={decorative}
        importantForAccessibility={decorative ? "no" : "auto"}
        {...(decorative ? {} : { accessibilityLabel: label })}
        {...(testID === undefined ? {} : { testID })}
        onError={() => {
          if (visual.animated) {
            setFailedAnimSrc(visual.src);
          } else {
            setFailedStillSrc(visual.src);
          }
        }}
        className={cn(EMOJI_BOX_CLASS[size], className)}
      />
    );
    if (canReplay) {
      return (
        <RNView collapsable={false} onTouchEnd={replay}>
          {image}
        </RNView>
      );
    }
    return image;
  }

  if (visual.kind === "bundled") {
    const image = (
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
      />
    );
    if (canReplay) {
      return (
        <RNView collapsable={false} onTouchEnd={replay}>
          {image}
        </RNView>
      );
    }
    return image;
  }

  return (
    <Text
      accessibilityLabel={decorative ? undefined : label}
      testID={testID}
      className={cn(EMOJI_BOX_CLASS[size], EMOJI_TEXT_CLASS[size], "text-center", className)}
    >
      {glyph}
    </Text>
  );
}
