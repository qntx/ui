import type { MediaSource } from "../media/source";

export type AudioProps = {
  src: MediaSource;
  onError?: (() => void) | undefined;
  className?: string | undefined;
  testID?: string | undefined;
};
