import type { EmojiSize } from "./emoji-size";

export type EmojiAltProps = {
  /** Shortcode or accessible text fallback displayed when emoji art cannot load. */
  readonly alt: string;
  readonly size?: EmojiSize | undefined;
  readonly className?: string | undefined;
  readonly testID?: string | undefined;
};
