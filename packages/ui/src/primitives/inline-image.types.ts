import type { MediaSource } from "../media/source";

export type InlineImageProps = {
  src: MediaSource;
  /** Required; for custom emoji pass the `:shortcode:` form. Also the load-error fallback text. */
  alt: string;
  /** Animated sources play only when set and reduced motion is off; otherwise the first frame. */
  animate?: boolean | undefined;
  /** Called on web click/Enter/Space and native long-press — e.g. opens the emoji detail. */
  onOpen?: (() => void) | undefined;
  testID?: string | undefined;
};
