import { Image as ExpoImage } from "expo-image";
import { useId, useState } from "react";
import type { ReactElement } from "react";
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
  const slotId = useId();
  const assets = useEmojiAssets();
  const resolution = useEmojiResolution(glyph);
  const bundled =
    resolution !== undefined && resolution.type !== "system" ? bundledEmoji(resolution) : undefined;
  const animatedCandidate =
    resolution?.type === "animated" && assets !== undefined
      ? safeEmojiUrl(assets.animated(resolution.animated.sha256))
      : undefined;
  const stillCandidate =
    typeof bundled !== "number" &&
    resolution !== undefined &&
    resolution.type !== "system" &&
    assets !== undefined
      ? safeEmojiUrl(assets.still(resolution.still.sha256, resolution.still.bundled))
      : undefined;
  const remoteKey = `${glyph}|${animatedCandidate ?? ""}|${stillCandidate ?? ""}`;
  const [failedRemoteKey, setFailedRemoteKey] = useState<string | undefined>(undefined);
  const remoteFailed = failedRemoteKey === remoteKey;
  const canAnimate = animate && animatedCandidate !== undefined && !remoteFailed;
  const playing = useAnimated(slotId, canAnimate);

  const label = alt ?? glyph;
  const visual = resolveEmojiVisual(
    glyph,
    resolution,
    remoteFailed ? undefined : assets,
    playing,
    bundled,
  );

  if (visual.kind === "image") {
    return (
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
          setFailedRemoteKey(remoteKey);
        }}
        className={cn(EMOJI_BOX_CLASS[size], className)}
      />
    );
  }

  if (visual.kind === "bundled") {
    return (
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
