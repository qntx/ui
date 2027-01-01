import type { EmojiSize } from "./emoji-size";

export type EmojiAltProps = {
  /** Shortcode or accessible text fallback displayed when emoji art cannot load. */
  readonly alt: string;
  readonly size?: EmojiSize | undefined;
  /** Hides decorative fallback text from assistive tech when an enclosing host carries the label. */
  readonly decorative?: boolean | undefined;
  readonly className?: string | undefined;
  readonly testID?: string | undefined;
};
