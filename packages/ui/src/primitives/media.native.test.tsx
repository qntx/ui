import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement, ReactNode } from "react";
import { StyleSheet } from "react-native";

import { colors } from "@qntx/ui-tokens";

import { testStrings } from "../../test-support/strings";
import { ItemVisibilityContext } from "../media/item-visibility";
import { playback } from "../media/playback";
import { MEDIA_MAX_HEIGHT } from "../media/size";
import { UiProvider } from "../provider/ui-provider";
import { testMedia } from "../testing/brands";
import { Audio } from "./audio";
import { ImageViewer } from "./image-viewer";
import { ScreenFocusContext } from "./screen-focus";
import { Video } from "./video";

type PlayerMock = {
  playing: boolean;
  muted: boolean;
  loop: boolean;
  duration: number;
  status: string;
  availableVideoTracks: Array<{ size?: { width: number; height: number } }>;
  currentTime: number;
  released: boolean;
  play: () => void;
  pause: () => void;
  release: () => void;
  seekTo: (seconds: number) => void;
  addListener: (event: string, callback: (payload: unknown) => void) => { remove: () => void };
  emit: (event: string, payload: unknown) => void;
};

type AudioPlayerMock = PlayerMock & {
  currentTime: number;
  duration: number;
  didJustFinish: boolean;
  isLoaded: boolean;
  isBuffering: boolean;
  error: string | null;
  version: number;
  emitStatus: (patch?: Partial<AudioPlayerMock>) => void;
};

type GalleryPropsMock = {
  initialIndex?: number;
  onIndexChange?: (index: number) => void;
  onSwipe?: (direction: string) => void;
  onVerticalPull?: (event: { translateY: number; released: boolean }) => void;
};

type ReactForMocks = {
  useRef: <T>(initial: T) => { current: T };
  useEffect: (effect: () => unknown, deps?: unknown[]) => void;
  useSyncExternalStore: (
    subscribe: (onChange: () => void) => () => void,
    getSnapshot: () => number,
  ) => number;
  createElement: (type: unknown, props: unknown, ...children: ReactNode[]) => ReactElement;
};

const mockVideoPlayers: PlayerMock[] = [];
// Set before render to give the next player an already-loaded duration, simulating a source
// whose events fired before the component's listeners subscribed.
const mockVideoDuration = { value: 0 };
const mockAudioPlayers: AudioPlayerMock[] = [];
const mockGalleryProps: { current: GalleryPropsMock | undefined } = { current: undefined };

function mockNewPlayer(players: PlayerMock[]): PlayerMock {
  const listeners = new Map<string, Set<(payload: unknown) => void>>();
  const inner = {
    playing: false,
    muted: false,
    loop: false,
    duration: mockVideoDuration.value,
    // A player created with a pre-loaded duration is already past loading, matching a source
    // whose metadata events fired before the component mounted.
    status: mockVideoDuration.value > 0 ? "readyToPlay" : "idle",
    availableVideoTracks: [] as Array<{ size?: { width: number; height: number } }>,
    currentTime: 0,
    released: false,
    play: () => {
      inner.playing = true;
    },
    pause: () => {
      inner.playing = false;
    },
    release: () => {
      inner.released = true;
    },
    seekTo: jest.fn(),
    addListener: (event: string, callback: (payload: unknown) => void) => {
      const set = listeners.get(event) ?? new Set();
      set.add(callback);
      listeners.set(event, set);
      return {
        remove: () => {
          set.delete(callback);
        },
      };
    },
    // The native player mutates its properties alongside each event; mirror that so render-time
    // reads (`player.duration`, `player.status`) agree with what listeners just heard.
    emit: (event: string, payload: unknown) => {
      const p = payload as Record<string, unknown>;
      if (event === "statusChange" && typeof p["status"] === "string") {
        inner.status = p["status"];
      } else if (event === "playingChange" && typeof p["isPlaying"] === "boolean") {
        inner.playing = p["isPlaying"];
      } else if (event === "mutedChange" && typeof p["muted"] === "boolean") {
        inner.muted = p["muted"];
      } else if (event === "sourceLoad") {
        if (typeof p["duration"] === "number") {
          inner.duration = p["duration"];
        }
        if (Array.isArray(p["availableVideoTracks"])) {
          inner.availableVideoTracks = p["availableVideoTracks"];
        }
      } else if (event === "timeUpdate" && typeof p["currentTime"] === "number") {
        inner.currentTime = p["currentTime"];
      }
      for (const callback of listeners.get(event) ?? []) {
        callback(payload);
      }
    },
  };
  // A released shared object rejects every call and property access; `emit`/`release`/`released`
  // are test handles, not real calls.
  const player = new Proxy(inner, {
    get: (target, prop) => {
      if (target.released && prop !== "release" && prop !== "released" && prop !== "emit") {
        throw new Error("Unable to find the native shared object");
      }
      return target[prop as keyof typeof target];
    },
    set: (target, prop, value) => {
      if (target.released) {
        throw new Error("Unable to find the native shared object");
      }
      target[prop as keyof typeof target] = value as never;
      return true;
    },
  });
  players.push(player);
  return player;
}

// expo-audio's useAudioPlayerStatus is a subscription-driven hook, so the mock routes
// status reads through useSyncExternalStore: every status mutation emits "statusChange",
// which re-renders inside the same act() scope as the action that caused it.
function mockNewAudioPlayer(): AudioPlayerMock {
  const player = mockNewPlayer(mockAudioPlayers) as AudioPlayerMock;
  player.currentTime = 0;
  player.duration = 120;
  player.didJustFinish = false;
  player.isLoaded = true;
  player.isBuffering = false;
  player.error = null;
  player.version = 0;
  player.emitStatus = (patch) => {
    Object.assign(player, patch);
    player.version += 1;
    player.emit("statusChange", {});
  };
  const { play, pause } = player;
  player.play = () => {
    play();
    player.emitStatus();
  };
  player.pause = () => {
    pause();
    player.emitStatus();
  };
  return player;
}

jest.mock("expo-video", () => {
  const React = jest.requireActual<ReactForMocks>("react");
  const { View } = jest.requireActual<{ View: unknown }>("react-native");
  return {
    useVideoPlayer: (source: string, setup?: (player: PlayerMock) => void): PlayerMock => {
      // Mirrors useReleasingSharedObject: a new source recreates the player during render, the
      // old one is released in a passive effect, and the current one in a passive unmount cleanup.
      const ref = React.useRef<{ source: string; player: PlayerMock } | undefined>(undefined);
      const previous =
        ref.current !== undefined && ref.current.source !== source ? ref.current.player : undefined;
      if (ref.current === undefined || ref.current.source !== source) {
        const player = mockNewPlayer(mockVideoPlayers);
        setup?.(player);
        ref.current = { source, player };
      }
      const next = ref.current.player;
      React.useEffect(() => {
        previous?.release();
      }, [source, previous]);
      React.useEffect(() => () => ref.current?.player.release(), []);
      return next;
    },
    VideoView: (props: Record<string, unknown>): ReactElement => React.createElement(View, props),
  };
});

jest.mock("expo-audio", () => {
  const React = jest.requireActual<ReactForMocks>("react");
  return {
    useAudioPlayer: (): AudioPlayerMock => {
      const ref = React.useRef<AudioPlayerMock | undefined>(undefined);
      ref.current ??= mockNewAudioPlayer();
      // Mirrors useReleasingSharedObject: the player is released in a passive unmount cleanup.
      React.useEffect(() => () => ref.current?.release(), []);
      return ref.current;
    },
    useAudioPlayerStatus: (player: AudioPlayerMock): AudioPlayerMock => {
      React.useSyncExternalStore(
        (onChange: () => void) => {
          const subscription = player.addListener("statusChange", onChange);
          return () => {
            subscription.remove();
          };
        },
        () => player.version,
      );
      return player;
    },
  };
});

jest.mock("react-native-zoom-toolkit", () => {
  const React = jest.requireActual<ReactForMocks>("react");
  const { View } = jest.requireActual<{ View: unknown }>("react-native");
  return {
    fitContainer: jest.fn((aspect: number) => ({ width: aspect * 100, height: 100 })),
    Gallery: (props: GalleryPropsMock): ReactElement => {
      mockGalleryProps.current = props;
      return React.createElement(View, { testID: "zoom-gallery" });
    },
  };
});

jest.mock("react-native-gesture-handler", () => {
  const React = jest.requireActual<ReactForMocks>("react");
  const { View } = jest.requireActual<{ View: unknown }>("react-native");
  return {
    GestureHandlerRootView: ({ children }: { children: ReactNode }): ReactElement =>
      React.createElement(View, null, children),
    GestureDetector: ({ children }: { children: ReactNode }): ReactElement =>
      React.createElement(View, null, children),
    GestureStateManager: { activate: () => {}, deactivate: () => {}, fail: () => {} },
    useExclusiveGestures: () => ({}),
    useManualGesture: () => ({}),
    usePanGesture: () => ({}),
    useTapGesture: () => ({}),
  };
});

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

async function renderUI(ui: ReactElement) {
  const rendered = await render(<UiProvider strings={testStrings}>{ui}</UiProvider>);
  return rendered;
}

beforeEach(() => {
  mockVideoPlayers.length = 0;
  mockAudioPlayers.length = 0;
  mockGalleryProps.current = undefined;
  mockVideoDuration.value = 0;
});

afterEach(() => {
  jest.restoreAllMocks();
});

function At({
  index,
  visible,
  children,
}: {
  index: number;
  visible: boolean;
  children: ReactNode;
}): ReactElement {
  return <ItemVisibilityContext value={{ index, visible }}>{children}</ItemVisibilityContext>;
}

function Visible({ children }: { children: ReactNode }): ReactElement {
  return (
    <At index={3} visible>
      {children}
    </At>
  );
}

function Hidden({ children }: { children: ReactNode }): ReactElement {
  return (
    <At index={3} visible={false}>
      {children}
    </At>
  );
}

function VisibleAt({ index, children }: { index: number; children: ReactNode }): ReactElement {
  return (
    <At index={index} visible>
      {children}
    </At>
  );
}

function OnScreen({ focused, children }: { focused: boolean; children: ReactNode }): ReactElement {
  return <ScreenFocusContext value={focused}>{children}</ScreenFocusContext>;
}

describe("Video (native)", () => {
  it("applies loop and plays muted when the list context says visible", async () => {
    await renderUI(
      <Visible>
        <Video src={testMedia("file:///v.mp4")} autoplay loop testID="video" />
      </Visible>,
    );
    const [player] = mockVideoPlayers;
    expect(player).toBeDefined();
    expect(player?.loop).toBe(true);
    expect(player?.playing).toBe(true);
    expect(player?.muted).toBe(true);
  });

  it("stays paused when the item is not visible", async () => {
    await renderUI(
      <Hidden>
        <Video src={testMedia("file:///v.mp4")} autoplay testID="video" />
      </Hidden>,
    );
    const [player] = mockVideoPlayers;
    expect(player?.playing).toBe(false);
  });

  it("a covered screen's candidate never autoplays, even when another target releases", async () => {
    await renderUI(
      <OnScreen focused={false}>
        <Visible>
          <Video src={testMedia("file:///v.mp4")} autoplay testID="video" />
        </Visible>
      </OnScreen>,
    );
    const [player] = mockVideoPlayers;
    expect(player?.playing).toBe(false);
    // A claim/release cycle (e.g. a stream page settling) re-arbitrates the pool; a blurred
    // candidate must stay out of it rather than starting behind the pushed route.
    const other = { play: jest.fn(), pause: jest.fn() };
    playback.claim(other);
    playback.release(other);
    expect(player?.playing).toBe(false);
  });

  it("re-offers its candidate when the screen refocuses", async () => {
    const tree = (focused: boolean): ReactElement => (
      <UiProvider strings={testStrings}>
        <OnScreen focused={focused}>
          <Visible>
            <Video src={testMedia("file:///v.mp4")} autoplay testID="video" />
          </Visible>
        </OnScreen>
      </UiProvider>
    );
    const view = await render(tree(false));
    const [player] = mockVideoPlayers;
    expect(player?.playing).toBe(false);
    await view.rerender(tree(true));
    expect(player?.playing).toBe(true);
    expect(player?.muted).toBe(true);
    // Blurring again withdraws the playing candidate.
    await view.rerender(tree(false));
    expect(player?.playing).toBe(false);
  });

  it("pauses and releases a claimed video when the screen blurs", async () => {
    const view = await renderUI(
      <OnScreen focused>
        <Visible>
          <Video src={testMedia("file:///v.mp4")} autoplay testID="video" />
        </Visible>
      </OnScreen>,
    );
    const [player] = mockVideoPlayers;
    // User unmute claims the video.
    await act(() => {
      player?.emit("playingChange", { isPlaying: true, oldIsPlaying: false });
      player?.emit("mutedChange", { muted: true });
    });
    const button = screen.getByTestId("video-unmute");
    await act(async () => {
      await fireEvent.press(button);
    });
    expect(player?.playing).toBe(true);
    const releaseSpy = jest.spyOn(playback, "release");
    await view.rerender(
      <UiProvider strings={testStrings}>
        <OnScreen focused={false}>
          <Visible>
            <Video src={testMedia("file:///v.mp4")} autoplay testID="video" />
          </Visible>
        </OnScreen>
      </UiProvider>,
    );
    expect(player?.playing).toBe(false);
    expect(releaseSpy).toHaveBeenCalled();
  });

  it("a loop-wrap pause that recovers is not treated as a user stop", async () => {
    await renderUI(
      <Visible>
        <Video src={testMedia("file:///v.mp4")} autoplay loop testID="video" />
      </Visible>,
    );
    const [player] = mockVideoPlayers;
    expect(player?.playing).toBe(true);
    const releaseSpy = jest.spyOn(playback, "release");
    const claimSpy = jest.spyOn(playback, "claim");
    jest.useFakeTimers();
    await act(() => {
      player?.emit("playingChange", { isPlaying: false, oldIsPlaying: true });
      player?.emit("playingChange", { isPlaying: true, oldIsPlaying: false });
    });
    expect(releaseSpy).not.toHaveBeenCalled();
    expect(claimSpy).not.toHaveBeenCalled();
    await act(() => {
      jest.advanceTimersByTime(200);
    });
    expect(releaseSpy).not.toHaveBeenCalled();
  });

  it("a spontaneous pause that persists releases playback", async () => {
    await renderUI(
      <Visible>
        <Video src={testMedia("file:///v.mp4")} autoplay testID="video" />
      </Visible>,
    );
    const [player] = mockVideoPlayers;
    expect(player?.playing).toBe(true);
    const releaseSpy = jest.spyOn(playback, "release");
    jest.useFakeTimers();
    await act(() => {
      player?.emit("playingChange", { isPlaying: false, oldIsPlaying: true });
    });
    expect(releaseSpy).not.toHaveBeenCalled();
    await act(() => {
      jest.advanceTimersByTime(200);
    });
    expect(releaseSpy).toHaveBeenCalledTimes(1);
    expect(player?.playing).toBe(false);
  });

  it("treats a user playingChange as a claim", async () => {
    const claimSpy = jest.spyOn(playback, "claim");
    await renderUI(<Video src={testMedia("file:///v.mp4")} testID="video" />);
    const [player] = mockVideoPlayers;
    // A user-initiated play (no coordinator flag) must claim playback.
    await act(() => {
      player?.emit("playingChange", { isPlaying: true, oldIsPlaying: false });
    });
    expect(claimSpy).toHaveBeenCalledTimes(1);
  });

  it("shows an unmute button while autoplaying and claims on unmute", async () => {
    await renderUI(
      <Visible>
        <Video src={testMedia("file:///v.mp4")} autoplay testID="video" />
      </Visible>,
    );
    const [player] = mockVideoPlayers;
    await act(() => {
      player?.emit("mutedChange", { muted: true });
      player?.emit("playingChange", { isPlaying: true, oldIsPlaying: false });
    });
    const button = screen.getByTestId("video-unmute");
    const claimSpy = jest.spyOn(playback, "claim");
    await act(async () => {
      await fireEvent.press(button);
    });
    expect(player?.muted).toBe(false);
    expect(claimSpy).toHaveBeenCalledTimes(1);
  });

  it("a stale coordinator pause does not swallow the next user action", async () => {
    const view = await renderUI(
      <At index={3} visible>
        <Video src={testMedia("file:///v.mp4")} autoplay testID="video" />
      </At>,
    );
    const [player] = mockVideoPlayers;
    expect(player?.playing).toBe(true);
    // Scroll out: the coordinator pauses the player, but no playingChange event ever arrives.
    await view.rerender(
      <UiProvider strings={testStrings}>
        <At index={3} visible={false}>
          <Video src={testMedia("file:///v.mp4")} autoplay testID="video" />
        </At>
      </UiProvider>,
    );
    expect(player?.playing).toBe(false);
    const claimSpy = jest.spyOn(playback, "claim");
    const releaseSpy = jest.spyOn(playback, "release");
    await act(() => {
      player?.emit("playingChange", { isPlaying: true, oldIsPlaying: false });
    });
    expect(claimSpy).toHaveBeenCalledTimes(1);
    // A spontaneous pause is released after a short delay so a loop-wrap dip can cancel —
    // fake it so only the test's advance fires it.
    jest.useFakeTimers();
    await act(() => {
      player?.emit("playingChange", { isPlaying: false, oldIsPlaying: true });
    });
    await act(() => {
      jest.advanceTimersByTime(200);
    });
    expect(releaseSpy).toHaveBeenCalledTimes(1);
  });

  it("coordinator play then pause before playback starts still lets a user play claim", async () => {
    await renderUI(
      <Visible>
        <Video src={testMedia("file:///v.mp4")} autoplay testID="video" />
      </Visible>,
    );
    const [player] = mockVideoPlayers;
    // A higher-rank candidate wins before the first playingChange arrives.
    await renderUI(
      <VisibleAt index={1}>
        <Video src={testMedia("file:///top.mp4")} autoplay testID="top" />
      </VisibleAt>,
    );
    expect(player?.playing).toBe(false);
    const claimSpy = jest.spyOn(playback, "claim");
    await act(() => {
      player?.emit("playingChange", { isPlaying: true, oldIsPlaying: false });
    });
    expect(claimSpy).toHaveBeenCalledTimes(1);
  });

  it("keeps a coordinator-paused autoplay candidate in the pool", async () => {
    // The lower item plays first; a higher-rank candidate then takes over and the
    // coordinator pauses it.
    await renderUI(
      <VisibleAt index={3}>
        <Video src={testMedia("file:///low.mp4")} autoplay testID="low" />
      </VisibleAt>,
    );
    const view = await renderUI(
      <At index={1} visible>
        <Video src={testMedia("file:///top.mp4")} autoplay testID="top" />
      </At>,
    );
    const [lowPlayer, topPlayer] = mockVideoPlayers;
    expect(topPlayer?.playing).toBe(true);
    expect(lowPlayer?.playing).toBe(false);
    const releaseSpy = jest.spyOn(playback, "release");
    // The coordinator pause event must not release the paused candidate.
    await act(() => {
      lowPlayer?.emit("playingChange", { isPlaying: false, oldIsPlaying: true });
    });
    expect(releaseSpy).not.toHaveBeenCalled();
    // Once the winner leaves, the paused candidate resumes.
    await view.rerender(
      <UiProvider strings={testStrings}>
        <At index={1} visible={false}>
          <Video src={testMedia("file:///top.mp4")} autoplay testID="top" />
        </At>
      </UiProvider>,
    );
    expect(topPlayer?.playing).toBe(false);
    expect(lowPlayer?.playing).toBe(true);
  });

  it("shows the poster again for a new src until that player's first frame", async () => {
    const fireFirstFrame = async (): Promise<void> => {
      await act(() => {
        const props = screen.getByTestId("video").props as {
          onFirstFrameRender?: () => void;
        };
        props.onFirstFrameRender?.();
      });
    };
    const view = await renderUI(
      <Video src={testMedia("file:///a.mp4")} poster={testMedia("file:///p.png")} testID="video" />,
    );
    const posterCount = (): number =>
      view.queryAllByTestId("video-poster", { includeHiddenElements: true }).length;
    expect(posterCount()).toBe(1);
    await fireFirstFrame();
    expect(posterCount()).toBe(0);

    await view.rerender(
      <UiProvider strings={testStrings}>
        <Video
          src={testMedia("file:///b.mp4")}
          poster={testMedia("file:///p.png")}
          testID="video"
        />
      </UiProvider>,
    );
    // The new player has not rendered a frame yet, so the poster is back.
    expect(mockVideoPlayers).toHaveLength(2);
    expect(posterCount()).toBe(1);
    await fireFirstFrame();
    expect(posterCount()).toBe(0);
  });

  const flatStyle = (node: { props: unknown }): ReturnType<typeof StyleSheet.flatten> =>
    StyleSheet.flatten((node.props as { style?: Parameters<typeof StyleSheet.flatten>[0] }).style);
  // The box is the video's parent; its first child is the in-flow sizer that carries the ratio.
  const box = (testID: string): NonNullable<ReturnType<typeof screen.getByTestId>["parent"]> => {
    const container = screen.getByTestId(testID).parent;
    if (container === null) {
      throw new Error("video box missing");
    }
    return container;
  };
  const boxRatio = (testID: string): number | undefined => {
    const [sizer] = box(testID).children;
    if (sizer === undefined || typeof sizer === "string") {
      return undefined;
    }
    const style = flatStyle(sizer);
    return typeof style?.aspectRatio === "number" ? style.aspectRatio : undefined;
  };

  it("switches from the 16:9 placeholder to the loaded track size under the 510 cap", async () => {
    await renderUI(<Video src={testMedia("file:///v.mp4")} testID="video" />);
    expect(boxRatio("video")).toBe(16 / 9);
    // The cap is pure layout: the box clips the sizer at MEDIA_MAX_HEIGHT, no measured width.
    expect(flatStyle(box("video"))?.maxHeight).toBe(MEDIA_MAX_HEIGHT);
    const [player] = mockVideoPlayers;
    await act(() => {
      player?.emit("sourceLoad", {
        availableVideoTracks: [{ size: { width: 720, height: 1280 } }],
      });
      player?.emit("statusChange", { status: "readyToPlay" });
    });
    expect(boxRatio("video")).toBeCloseTo(720 / 1280);
  });

  it("keeps a declared aspectRatio over the loaded track size", async () => {
    await renderUI(<Video src={testMedia("file:///v.mp4")} aspectRatio={4 / 3} testID="video" />);
    const [player] = mockVideoPlayers;
    await act(() => {
      player?.emit("sourceLoad", {
        availableVideoTracks: [{ size: { width: 720, height: 1280 } }],
      });
    });
    expect(boxRatio("video")).toBe(4 / 3);
  });

  it("fits contain in controls mode and cover in preview mode", async () => {
    await renderUI(<Video src={testMedia("file:///v.mp4")} testID="video" />);
    expect((screen.getByTestId("video").props as { contentFit: string }).contentFit).toBe(
      "contain",
    );
    await renderUI(
      <Video src={testMedia("file:///p.mp4")} testID="preview" onPress={() => undefined} />,
    );
    expect((screen.getByTestId("preview").props as { contentFit: string }).contentFit).toBe(
      "cover",
    );
  });

  it("shows the remaining-time badge from an already-loaded duration", async () => {
    // A source that finished loading before the listeners subscribed emits nothing new; the
    // event hooks seed from the player's current properties instead.
    mockVideoDuration.value = 95;
    await renderUI(
      <Video src={testMedia("file:///v.mp4")} testID="video" onPress={() => undefined} />,
    );
    expect(screen.getByTestId("video-remaining").props["children"]).toBe("1:35");
  });

  it("shows the remaining-time badge once the player is ready", async () => {
    await renderUI(
      <Video src={testMedia("file:///v.mp4")} testID="video" onPress={() => undefined} />,
    );
    const [player] = mockVideoPlayers;
    await act(() => {
      player?.emit("sourceLoad", { duration: 95, availableVideoTracks: [] });
      player?.emit("statusChange", { status: "readyToPlay" });
    });
    expect(screen.getByTestId("video-remaining").props["children"]).toBe("1:35");
    await act(() => {
      player?.emit("playingChange", { isPlaying: true, oldIsPlaying: false });
      player?.emit("timeUpdate", { currentTime: 30 });
    });
    expect(screen.getByTestId("video-remaining").props["children"]).toBe("1:05");
    // Back to paused: the badge shows the clip's duration again.
    await act(() => {
      player?.emit("playingChange", { isPlaying: false, oldIsPlaying: true });
    });
    expect(screen.getByTestId("video-remaining").props["children"]).toBe("1:35");
  });

  it("unmounting an autoplaying preview never touches the released player", async () => {
    const view = await renderUI(
      <Visible>
        <Video src={testMedia("file:///v.mp4")} autoplay testID="video" />
      </Visible>,
    );
    const [player] = mockVideoPlayers;
    expect(player?.playing).toBe(true);
    // The unmount cleanup unregisters before expo releases the player — any call after
    // `released` throws, so a clean unmount proves the ordering.
    await act(async () => {
      await view.unmount();
    });
    expect(player?.released).toBe(true);
  });

  it("swapping src while autoplaying releases the old player without touching it", async () => {
    const view = await renderUI(
      <Visible>
        <Video src={testMedia("file:///a.mp4")} autoplay testID="video" />
      </Visible>,
    );
    const [first] = mockVideoPlayers;
    await act(async () => {
      await view.rerender(
        <UiProvider strings={testStrings}>
          <Visible>
            <Video src={testMedia("file:///b.mp4")} autoplay testID="video" />
          </Visible>
        </UiProvider>,
      );
    });
    expect(mockVideoPlayers).toHaveLength(2);
    expect(first?.released).toBe(true);
  });

  // Integration check: the overlay is a pressesSurface target, so its onPress carries the same
  // tap-slop veto — a swipe across the card must not open the video (the card-swipe bug).
  it("ignores an overlay press whose release moved past the tap slop", async () => {
    const onPress = jest.fn();
    await renderUI(<Video src={testMedia("file:///v.mp4")} testID="video" onPress={onPress} />);
    await fireEvent(screen.getByTestId("video-open"), "pressIn", {
      nativeEvent: { pageX: 100, pageY: 200, timestamp: 3000 },
    });
    await fireEvent(screen.getByTestId("video-open"), "pressOut");
    await fireEvent.press(screen.getByTestId("video-open"), {
      nativeEvent: { pageX: 140, pageY: 200, timestamp: 3100 },
    });
    expect(onPress).not.toHaveBeenCalled();
  });
});

function backgroundsWithin(node: ReturnType<typeof screen.getByTestId>): unknown[] {
  return [
    StyleSheet.flatten(node.props["style"])?.backgroundColor,
    ...node.children.flatMap((child) =>
      typeof child === "string" ? [] : backgroundsWithin(child),
    ),
  ];
}

describe("Audio (native)", () => {
  it("toggles playback and claims/releases through the coordinator", async () => {
    const claimSpy = jest.spyOn(playback, "claim");
    const releaseSpy = jest.spyOn(playback, "release");
    await renderUI(<Audio src={testMedia("file:///a.m4a")} testID="audio" />);
    // Flush the mount effects so the status subscription is active before we emit.
    await act(() => {});
    const [player] = mockAudioPlayers;

    await act(async () => {
      await fireEvent.press(screen.getByTestId("audio-toggle"));
    });
    expect(player?.playing).toBe(true);
    expect(claimSpy).toHaveBeenCalledTimes(1);

    await act(async () => {
      await fireEvent.press(screen.getByTestId("audio-toggle"));
    });
    expect(player?.playing).toBe(false);
    expect(releaseSpy).toHaveBeenCalledTimes(1);
  });

  it("seeks once when an accessibility step commits on the scrubber", async () => {
    await renderUI(<Audio src={testMedia("file:///a.m4a")} testID="audio" />);
    const [player] = mockAudioPlayers;
    // The iOS SwiftUI host mounts once the wrapper reports a non-zero layout.
    await act(async () => {
      await fireEvent(screen.getByTestId("audio-seek"), "layout", {
        nativeEvent: { layout: { x: 0, y: 0, width: 200, height: 48 } },
      });
    });
    await act(async () => {
      await fireEvent(screen.getByLabelText("Audio position"), "accessibilityAction", {
        nativeEvent: { actionName: "increment" },
      });
    });
    expect(player?.seekTo).toHaveBeenCalledTimes(1);
  });

  it("paints the scrubber in ink, not scrim, on the light card", async () => {
    await renderUI(<Audio src={testMedia("file:///a.m4a")} testID="audio" />);
    const fills = backgroundsWithin(screen.getByTestId("audio-seek"));
    expect(fills).toContain(colors.native.light["fg.default"]);
    expect(fills).toContain(colors.native.light["border.strong"]);
    expect(fills).not.toContain(colors.native.light.onScrim);
  });

  it("reports playback errors", async () => {
    const onError = jest.fn();
    await renderUI(<Audio src={testMedia("file:///a.m4a")} testID="audio" onError={onError} />);
    const [player] = mockAudioPlayers;
    await act(() => {
      player?.emitStatus({ error: "decoder failed" });
    });
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it("unmounting a claimed player never touches it after release", async () => {
    const view = await renderUI(<Audio src={testMedia("file:///a.m4a")} testID="audio" />);
    const [player] = mockAudioPlayers;
    await act(async () => {
      await fireEvent.press(screen.getByTestId("audio-toggle"));
    });
    expect(player?.playing).toBe(true);
    await act(async () => {
      await view.unmount();
    });
    expect(player?.released).toBe(true);
  });
});

describe("ImageViewer (native)", () => {
  const images = [
    { src: testMedia("file:///a.png"), alt: "a" },
    { src: testMedia("file:///b.png"), alt: "b" },
    { src: testMedia("file:///c.png"), alt: "c" },
  ];

  it("shows the dots label for the initial index and forwards swipe/close callbacks", async () => {
    const onClose = jest.fn();
    await renderUI(<ImageViewer images={images} index={1} open onClose={onClose} />);
    expect(screen.getByLabelText("Image 2 of 3")).toBeOnTheScreen();
    expect(mockGalleryProps.current?.initialIndex).toBe(1);

    await act(() => {
      mockGalleryProps.current?.onIndexChange?.(2);
    });
    expect(screen.getByLabelText("Image 3 of 3")).toBeOnTheScreen();

    await act(() => {
      mockGalleryProps.current?.onVerticalPull?.({ translateY: 30, released: false });
      mockGalleryProps.current?.onVerticalPull?.({ translateY: 30, released: true });
    });
    expect(onClose).not.toHaveBeenCalled();

    await act(() => {
      mockGalleryProps.current?.onVerticalPull?.({ translateY: 120, released: false });
      mockGalleryProps.current?.onVerticalPull?.({ translateY: 120, released: true });
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("close button calls onClose", async () => {
    const onClose = jest.fn();
    await renderUI(<ImageViewer images={images} index={0} open onClose={onClose} />);
    await act(async () => {
      await fireEvent.press(screen.getByLabelText("Close"));
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
