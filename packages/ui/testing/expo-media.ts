// Inert expo-video/expo-audio stubs for jest: the real modules evaluate
// NativeVideoModule.VideoPlayer.prototype at import time, which crashes in
// jest's auto-mocked native modules. Suites that render media components mock
// these modules per-file; everything else only needs the import to not throw.
import { createElement } from "react";
import type { ReactElement } from "react";
import { View } from "react-native";

const noop = (): void => undefined;
const resolve = async (): Promise<void> => {
  await Promise.resolve();
};

type PlayerStub = {
  playing: boolean;
  muted: boolean;
  loop: boolean;
  status: string;
  duration: number;
  currentTime: number;
  availableVideoTracks: Array<{ size: { width: number; height: number } }>;
  timeUpdateEventInterval: number;
  play: () => void;
  pause: () => void;
  seekTo: () => Promise<void>;
  release: () => void;
  addListener: () => { remove: () => void };
};

export function useVideoPlayer(): PlayerStub {
  return {
    playing: false,
    muted: false,
    loop: false,
    status: "idle",
    duration: 0,
    currentTime: 0,
    availableVideoTracks: [],
    timeUpdateEventInterval: 0,
    play: noop,
    pause: noop,
    seekTo: resolve,
    release: noop,
    addListener: () => ({ remove: noop }),
  };
}

export function VideoView(props: Record<string, unknown>): ReactElement {
  return createElement(View, props);
}

export function useAudioPlayer(): PlayerStub {
  return useVideoPlayer();
}

export function useAudioPlayerStatus(): {
  playing: boolean;
  currentTime: number;
  duration: number;
  didJustFinish: boolean;
  isLoaded: boolean;
  isBuffering: boolean;
  error: string | undefined;
} {
  return {
    playing: false,
    currentTime: 0,
    duration: 0,
    didJustFinish: false,
    isLoaded: true,
    isBuffering: false,
    error: undefined,
  };
}
