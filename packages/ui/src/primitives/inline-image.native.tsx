import { Image as ExpoImage } from "expo-image";
import type { ReactElement } from "react";
import { useState } from "react";
import { Text as RNText } from "react-native";

import { useReducedMotion } from "../hooks/use-reduced-motion";
import type { InlineImageProps } from "./inline-image.types";

const LINE_IMAGE_SIZE = 20;

/**
 * An image flowing inside a `Text` at line height — used for custom emoji. RN draws an image nested
 * in a Text inline at its fixed size; a dead source reads as its `alt` text. `onOpen` promotes the
 * wrapping Text to a button so a long-press opens the emoji detail.
 */
export function InlineImage({ src, alt, animate, onOpen, testID }: InlineImageProps): ReactElement {
  const motionAllowed = !useReducedMotion();
  const playing = animate === true && motionAllowed;
  const [failed, setFailed] = useState(false);
  return (
    <RNText
      {...(onOpen === undefined
        ? {}
        : { onLongPress: onOpen, accessibilityRole: "button" as const })}
      accessibilityLabel={alt}
    >
      {failed ? (
        alt
      ) : (
        <ExpoImage
          source={{ uri: src }}
          autoplay={playing}
          testID={testID}
          accessibilityLabel={alt}
          style={{ width: LINE_IMAGE_SIZE, height: LINE_IMAGE_SIZE }}
          onError={() => {
            setFailed(true);
          }}
        />
      )}
    </RNText>
  );
}
