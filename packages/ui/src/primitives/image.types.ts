import type { MediaSource } from "../media/source";

export type ImagePlaceholder = {
  /** Base64-encoded thumbhash bytes. */
  thumbhash?: string | undefined;
  blurhash?: string | undefined;
};

export type ImageContentFit = "cover" | "contain";

export type ImagePriority = "high" | "normal" | "low";

export type ImageProps = {
  src: MediaSource;
  /** Required; pass "" for decorative images. */
  alt: string;
  placeholder?: ImagePlaceholder | undefined;
  contentFit?: ImageContentFit | undefined;
  priority?: ImagePriority | undefined;
  /** Width / height; reserves layout space before the image loads. */
  aspectRatio?: number | undefined;
  /** Native `blurRadius` (pt) for scrim-style backgrounds; web applies a CSS blur. */
  blurRadius?: number | undefined;
  /** Native fade-in duration in ms (expo-image `transition`); 0 disables it. Web never fades. */
  transition?: number | undefined;
  /** Reports the intrinsic size once the image has loaded. */
  onLoad?: ((size: { width: number; height: number }) => void) | undefined;
  onError?: (() => void) | undefined;
  className?: string | undefined;
  testID?: string | undefined;
};
