import type { EmojiSize } from "./emoji-size";

export type EmojiProps = {
  /** Unicode emoji sequence to resolve and render. */
  readonly glyph: string;
  /** Accessible label for the emoji; defaults to `glyph` when not decorative. */
  readonly alt?: string | undefined;
  readonly size?: EmojiSize | undefined;
  /** Plays animated art when allowed by reduced motion, visibility, and playback slot cap. */
  readonly animate?: boolean | undefined;
  /** Marks decorative host cells (e.g. picker buttons that provide their own label). */
  readonly decorative?: boolean | undefined;
  readonly className?: string | undefined;
  readonly testID?: string | undefined;
};
