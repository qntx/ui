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

type EmojiImageFrameProps = {
  readonly activeSrc: string;
  readonly alt: string;
  readonly size: NonNullable<EmojiImageProps["size"]>;
  readonly playing: boolean;
  readonly decorative: boolean;
  readonly onOpen: EmojiImageProps["onOpen"];
  readonly onLongPress: EmojiImageProps["onLongPress"];
  readonly onLoad: EmojiImageProps["onLoad"];
  readonly onError: EmojiImageProps["onError"];
  readonly className: EmojiImageProps["className"];
  readonly testID: EmojiImageProps["testID"];
};

function EmojiImageFrame({
  activeSrc,
  alt,
  size,
  playing,
  decorative,
  onOpen,
  onLongPress,
  onLoad,
  onError,
  className,
  testID,
}: EmojiImageFrameProps): ReactElement {
  const cn = useCn();
  const [failed, setFailed] = useState(false);
  const interactive = onOpen !== undefined || onLongPress !== undefined;

  if (failed) {
    return (
      <EmojiAlt
        alt={alt}
        size={size}
        decorative={!interactive && decorative}
        className={className}
        testID={testID}
      />
    );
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
      {...(testID === undefined || interactive ? {} : { testID })}
      {...(onLoad === undefined
        ? {}
        : {
            onLoad: () => {
              onLoad();
            },
          })}
      onError={() => {
        setFailed(true);
        onError?.();
      }}
      className={interactive ? "size-full" : cn(EMOJI_BOX_CLASS[size], className)}
    />
  );

  if (interactive) {
    return (
      <Pressable
        feedback="control"
        accessible
        accessibilityLabel={alt}
        {...(onOpen === undefined
          ? {}
          : {
              onPress: () => {
                onOpen();
              },
            })}
        {...(onLongPress === undefined
          ? {}
          : {
              onLongPress: () => {
                onLongPress();
              },
            })}
        className={cn("items-center justify-center", EMOJI_BOX_CLASS[size], className)}
        testID={testID}
      >
        {image}
      </Pressable>
    );
  }

  return image;
}

/** Custom/pack emoji image with reduced-motion freezing, slot gating, and `EmojiAlt` fallback. */
export function EmojiImage({
  src,
  stillSrc,
  alt,
  size = "md",
  animate = false,
  decorative = false,
  onOpen,
  onLongPress,
  onLoad,
  onError,
  className,
  testID,
}: EmojiImageProps): ReactElement {
  const slotId = useId();
  const safeSrc = safeEmojiUrl(src);
  const safeStill = safeEmojiUrl(stillSrc);
  const { playing } = useAnimated(slotId, animate && safeSrc !== undefined);
  const interactive = onOpen !== undefined || onLongPress !== undefined;

  const activeSrc = playing ? safeSrc : (safeStill ?? safeSrc);
  if (activeSrc === undefined) {
    return (
      <EmojiAlt
        alt={alt}
        size={size}
        decorative={!interactive && decorative}
        className={className}
        testID={testID}
      />
    );
  }

  return (
    <EmojiImageFrame
      key={activeSrc}
      activeSrc={activeSrc}
      alt={alt}
      size={size}
      playing={playing}
      decorative={decorative}
      onOpen={onOpen}
      onLongPress={onLongPress}
      onLoad={onLoad}
      onError={onError}
      className={className}
      testID={testID}
    />
  );
}
