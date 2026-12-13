import { Image as ExpoImage } from "expo-image";
import { use } from "react";
import type { ReactElement } from "react";
import { withUniwind } from "uniwind";

import { motion } from "@qntx/ui-tokens";

import { ImageBlurContext } from "./image-blur";
import type { ImageProps } from "./image.types";

const UniImage = withUniwind(ExpoImage);

export function Image({
  src,
  alt,
  placeholder,
  contentFit = "cover",
  priority = "normal",
  aspectRatio,
  blurRadius,
  transition,
  onLoad,
  onError,
  className,
  testID,
}: ImageProps): ReactElement {
  const contextBlur = use(ImageBlurContext);
  const effectiveBlur = blurRadius ?? (contextBlur > 0 ? contextBlur : undefined);
  let placeholderSource: { thumbhash: string } | { blurhash: string } | undefined;
  if (placeholder?.thumbhash === undefined) {
    if (placeholder?.blurhash !== undefined) {
      placeholderSource = { blurhash: placeholder.blurhash };
    }
  } else {
    placeholderSource = { thumbhash: placeholder.thumbhash };
  }
  return (
    <UniImage
      source={{ uri: src }}
      placeholderContentFit={contentFit}
      contentFit={contentFit}
      transition={transition ?? motion.duration.fast}
      cachePolicy="memory-disk"
      priority={priority}
      alt={alt}
      accessibilityElementsHidden={alt === ""}
      {...(placeholderSource === undefined ? {} : { placeholder: placeholderSource })}
      {...(alt === "" ? { importantForAccessibility: "no" as const } : {})}
      {...(aspectRatio === undefined ? {} : { style: { aspectRatio } })}
      {...(effectiveBlur === undefined ? {} : { blurRadius: effectiveBlur })}
      {...(onLoad === undefined
        ? {}
        : {
            onLoad: (event: { source: { width: number; height: number } }) => {
              onLoad({ width: event.source.width, height: event.source.height });
            },
          })}
      {...(onError === undefined ? {} : { onError: () => onError() })}
      {...(className === undefined ? {} : { className })}
      {...(testID === undefined ? {} : { testID })}
    />
  );
}
