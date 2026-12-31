import type { ReactElement } from "react";

import { Text } from "../primitives/text";
import { useCn } from "../provider/ui-hooks";
import type { EmojiAltProps } from "./emoji-alt.types";
import { EMOJI_TEXT_CLASS } from "./emoji-size";

/** Accessible shortcode or text fallback rendered when emoji art is unavailable or broken. */
export function EmojiAlt({ alt, size = "inline", className, testID }: EmojiAltProps): ReactElement {
  const cn = useCn();
  return (
    <Text
      accessibilityLabel={alt}
      testID={testID}
      className={cn(
        "text-muted bg-surface rounded-sm px-1 font-mono",
        EMOJI_TEXT_CLASS[size],
        className,
      )}
    >
      {alt}
    </Text>
  );
}
