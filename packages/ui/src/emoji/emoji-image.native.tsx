import { Image as ExpoImage } from "expo-image";
import { useId, useState } from "react";
import type { ReactElement } from "react";
import { withUniwind } from "uniwind";

import { Pressable } from "../primitives/pressable";
import { useCn } from "../provider/ui-hooks";
import { EmojiAlt } from "./emoji-alt";
import type { EmojiImageProps } from "./emoji-image.types";
import { EMOJI_BOX_CLASS } from "./emoji-size";
import { safeEmojiUrl } from "./emoji-url";
import { useAnimated } from "./use-animated";

const UniImage = withUniwind(ExpoImage);

/** Custom/pack emoji image with reduced-motion freezing, slot gating, and `EmojiAlt` fallback. */
export function EmojiImage({
  src,
  stillSrc,
  alt,
  size = "md",
  animate = false,
  decorative = false,
  onOpen,
  onLoad,
  onError,
  className,
  testID,
}: EmojiImageProps): ReactElement {
  const cn = useCn();
  const slotId = useId();
  const safeSrc = safeEmojiUrl(src);
  const safeStill = safeEmojiUrl(stillSrc);
  const [failedSrc, setFailedSrc] = useState<string | undefined>(undefined);
  const playing = useAnimated(slotId, animate && safeSrc !== undefined);

  const activeSrc = playing ? safeSrc : (safeStill ?? safeSrc);
  if (activeSrc === undefined || failedSrc === activeSrc) {
    return <EmojiAlt alt={alt} size={size} className={className} testID={testID} />;
  }

  const image = (
    <UniImage
      source={{ uri: activeSrc }}
      contentFit="contain"
      cachePolicy="memory-disk"
      autoplay={playing}
      alt={decorative ? "" : alt}
      accessibilityElementsHidden={decorative}
      importantForAccessibility={decorative ? "no" : "auto"}
      {...(decorative ? {} : { accessibilityLabel: alt })}
      {...(testID === undefined || onOpen !== undefined ? {} : { testID })}
      {...(onLoad === undefined
        ? {}
        : {
            onLoad: () => {
              onLoad();
            },
          })}
      onError={() => {
        setFailedSrc(activeSrc);
        onError?.();
      }}
      className={onOpen === undefined ? cn(EMOJI_BOX_CLASS[size], className) : "size-full"}
    />
  );

  if (onOpen !== undefined) {
    return (
      <Pressable
        feedback="control"
        onPress={onOpen}
        accessible={!decorative}
        accessibilityLabel={decorative ? undefined : alt}
        className={cn("items-center justify-center", EMOJI_BOX_CLASS[size], className)}
        testID={testID}
      >
        {image}
      </Pressable>
    );
  }

  return image;
}
