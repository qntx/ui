import type { EmojiSize } from "./emoji-size";

export type EmojiImageProps = {
  /** Remote or data-URI image source for custom/pack emoji. */
  readonly src: string | undefined;
  /** Optional static frame URL shown when paused or under reduced motion. */
  readonly stillSrc?: string | undefined;
  /** Required accessible text alternative (also rendered by `EmojiAlt` on fallback). */
  readonly alt: string;
  readonly size?: EmojiSize | undefined;
  /** Plays animated art when allowed by reduced motion, visibility, and playback slot cap. */
  readonly animate?: boolean | undefined;
  /** Marks decorative host cells (e.g. picker buttons that provide their own label). */
  readonly decorative?: boolean | undefined;
  /** Optional press handler (e.g. opening emoji details). */
  readonly onOpen?: (() => void) | undefined;
  /** Optional long-press (native) or context-menu (web) handler without capturing taps. */
  readonly onLongPress?: (() => void) | undefined;
  /** Fires when the image source finishes loading. */
  readonly onLoad?: (() => void) | undefined;
  /** Fires alongside the built-in `EmojiAlt` fallback when the image source fails to load. */
  readonly onError?: (() => void) | undefined;
  readonly className?: string | undefined;
  readonly testID?: string | undefined;
};
