import type { ReactElement } from "react";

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
  return (
    <span
      data-slot="emoji-alt"
      data-broken="true"
      data-testid={testID}
      aria-hidden={decorative ? true : undefined}
      className={cn(
        "text-muted bg-surface inline-flex items-center rounded-sm px-1 align-middle font-mono",
        EMOJI_TEXT_CLASS[size],
        className,
      )}
    >
      {alt}
    </span>
  );
}
