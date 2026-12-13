import type { MediaSource } from "../media/source";

export type VideoProps = {
  src: MediaSource;
  poster?: MediaSource | undefined;
  /**
   * Width / height of the box, e.g. imeta dims. Without it a 16:9 placeholder holds the slot until
   * media metadata reports the real ratio.
   */
  aspectRatio?: number | undefined;
  /** Muted autoplay while this video is the topmost visible candidate (MEDIA-AUTOPLAY). */
  autoplay?: boolean | undefined;
  loop?: boolean | undefined;
  accessibilityLabel?: string | undefined;
  onError?: (() => void) | undefined;
  /**
   * Set for timeline previews: hides the native controls, turns the whole surface into the
   * stream-opening press target and shows a remaining-time badge. Unset keeps the interactive
   * player with controls (dev gallery).
   */
  onPress?: (() => void) | undefined;
  className?: string | undefined;
  testID?: string | undefined;
};
