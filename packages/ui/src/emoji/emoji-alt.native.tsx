import type { ReactElement } from "react";
import { Text as RNText } from "react-native";

import { fontScale } from "@qntx/ui-tokens";

import { useNestedText } from "../primitives/text-ancestor";
import { useCn } from "../provider/ui-hooks";
import type { EmojiAltProps } from "./emoji-alt.types";
import { EMOJI_TEXT_CLASS } from "./emoji-size";

/** Accessible shortcode or text fallback rendered when emoji art is unavailable or broken. */
export function EmojiAlt({
  alt,
  size = "inline",
  decorative = false,
  className,
  testID,
}: EmojiAltProps): ReactElement {
  const cn = useCn();
  const nested = useNestedText();
  return (
    <RNText
      accessible={!decorative}
      accessibilityElementsHidden={decorative}
      importantForAccessibility={decorative ? "no" : "auto"}
      accessibilityLabel={decorative ? undefined : alt}
      maxFontSizeMultiplier={fontScale.content}
      testID={testID}
      className={cn(
        nested ? undefined : "text-body",
        "text-muted bg-surface rounded-sm px-1 font-mono",
        EMOJI_TEXT_CLASS[size],
        className,
      )}
    >
      {alt}
    </RNText>
  );
}
