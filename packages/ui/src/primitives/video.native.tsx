import { useVideoPlayer, VideoView } from "expo-video";
import { use, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
import { View as RNView } from "react-native";
import { useResolveClassNames, withUniwind } from "uniwind";

import { IconButton } from "../components/icon-button";
import { knownAspect, rememberAspect } from "../media/aspect-cache";
import { formatMediaTime } from "../media/format-time";
import { ItemVisibilityContext } from "../media/item-visibility";
import { playback } from "../media/playback";
import type { PlaybackTarget } from "../media/playback";
import { usePlayerValue } from "../media/player-value";
import { MEDIA_MAX_HEIGHT } from "../media/size";
import { useCn, useUiStrings } from "../provider/ui-hooks";
import { Image } from "./image";
import { Pressable } from "./pressable";
import { useScreenFocused } from "./screen-focus";
import { Text } from "./text";
import type { VideoProps } from "./video.types";
import { View } from "./view";

const UniVideoView = withUniwind(VideoView);

// expo-video cannot auto-size from metadata, so an unspecified ratio falls back to 16:9.
const FALLBACK_ASPECT_RATIO = 16 / 9;

type CoordinatorDesire = "play" | "pause";

type PlayerSource = {
  player: ReturnType<typeof useVideoPlayer>;
  duration: number | undefined;
  trackSize: { width: number; height: number } | undefined;
};

/** One read of an already-loaded player's clip length and track size. */
function loadedSource(player: PlayerSource["player"]): PlayerSource {
  const duration = player.duration > 0 ? player.duration : undefined;
  return {
    player,
    duration,
    trackSize: duration === undefined ? undefined : player.availableVideoTracks[0]?.size,
  };
}

export function Video({
  src,
  poster,
  aspectRatio,
  autoplay,
  loop,
  accessibilityLabel,
  onError,
  onPress,
  className,
  testID,
}: VideoProps): ReactElement {
  const cn = useCn();
  const strings = useUiStrings();
  const { index, visible } = use(ItemVisibilityContext);
  // The enclosing screen's focus — a pushed route leaves the list's viewability untouched, so
  // coverage alone never withdraws an offered candidate.
  const focused = useScreenFocused();
  const containerStyle = useResolveClassNames(cn("overflow-hidden", className));
  const player = useVideoPlayer(src);
  // The player instance is recreated when `src` changes; route target calls through a ref.
  const playerRef = useRef(player);
  // What the coordinator last asked the player to do. Events matching that desire are
  // coordinator-driven; anything else is user intent. Every event consumes the value so a stale
  // desire can never swallow a later user action.
  const desiredRef = useRef<CoordinatorDesire | undefined>(undefined);
  // expo-video dips isPlaying false→true for a few ms at every loop wrap — a spontaneous pause is
  // only the user stopping playback if it persists past the wrap.
  const pendingReleaseRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const claimedRef = useRef(false);
  const [claimed, setClaimed] = useState(false);
  // The player whose first frame rendered; a new `src` recreates the player and shows the poster
  // again until its own first frame arrives.
  const [firstFramePlayer, setFirstFramePlayer] = useState<typeof player | undefined>(undefined);
  const firstFrame = firstFramePlayer === player;

  const [target] = useState<PlaybackTarget>(() => ({
    play: () => {
      desiredRef.current = "play";
      playerRef.current.muted = true;
      playerRef.current.play();
    },
    pause: () => {
      desiredRef.current = "pause";
      playerRef.current.pause();
    },
  }));

  // expo-video releases the previous player in a passive effect on `src` change, so the ref
  // must already point at the new player — layout effects run first.
  useLayoutEffect(() => {
    playerRef.current = player;
    playerRef.current.loop = loop === true;
    // Progress ticks only matter for the preview's remaining-time badge.
    playerRef.current.timeUpdateEventInterval = onPress === undefined ? 0 : 0.5;
  }, [player, loop, onPress]);

  const claimByUser = (): void => {
    claimedRef.current = true;
    setClaimed(true);
    playback.claim(target);
  };

  useEffect(() => {
    if (focused && visible && autoplay === true) {
      playback.offer(target, index);
    } else {
      playback.withdraw(target);
    }
    if ((!visible || !focused) && claimedRef.current) {
      desiredRef.current = "pause";
      playerRef.current.pause();
      claimedRef.current = false;
      setClaimed(false);
      playback.release(target);
    }
  }, [focused, visible, index, autoplay, target]);

  // expo-video releases the player in a passive cleanup on unmount; unregistering in a layout
  // cleanup keeps the coordinator from pausing an already-released player.
  useLayoutEffect(
    () => () => {
      if (pendingReleaseRef.current !== undefined) {
        clearTimeout(pendingReleaseRef.current);
        pendingReleaseRef.current = undefined;
      }
      playback.withdraw(target);
      playback.release(target);
    },
    [target],
  );

  // The player starts loading before React subscribes, so events can land before any listener
  // exists. `usePlayerValue` reads through `useSyncExternalStore`, which seeds from the player's
  // current properties instead, closing the gap without polling; side effects keep a plain
  // `addListener` effect of their own.
  // Status transitions re-render so the duration/track reads below stay current.
  usePlayerValue(player, "statusChange", () => player.status);
  const isPlaying = usePlayerValue(player, "playingChange", () => player.playing);
  const muted = usePlayerValue(player, "mutedChange", () => player.muted);
  const currentTime = usePlayerValue(player, "timeUpdate", () => player.currentTime);

  const onPlayingChange = useEffectEvent(({ isPlaying: next }: { isPlaying: boolean }): void => {
    const desired = desiredRef.current;
    desiredRef.current = undefined;
    if (next) {
      // A deferred release is armed only by a spontaneous pause — any true edge disarms it: the
      // loop wrap's recovery, a coordinator re-play or the user resuming inside the window.
      if (pendingReleaseRef.current !== undefined) {
        clearTimeout(pendingReleaseRef.current);
        pendingReleaseRef.current = undefined;
        return;
      }
      if (desired === "play") {
        return;
      }
      claimedRef.current = true;
      setClaimed(true);
      playback.claim(target);
      return;
    }
    if (desired === "pause") {
      return;
    }
    pendingReleaseRef.current ??= setTimeout(() => {
      pendingReleaseRef.current = undefined;
      claimedRef.current = false;
      setClaimed(false);
      playback.release(target);
    }, 150);
  });
  const onStatusChange = useEffectEvent(({ status: next }: { status: string }): void => {
    if (next === "error") {
      onError?.();
    }
  });
  // Clip length and track size, stamped with the player they describe. A new player (new `src`)
  // reads its properties once — it may already have loaded — and sourceLoad keeps them current;
  // nothing reads the player's properties on every render, which made the Expo module convert the
  // native track array on each pass.
  const [source, setSource] = useState(() => loadedSource(player));
  const current = source.player === player ? source : loadedSource(player);
  useEffect(() => {
    const playing = player.addListener("playingChange", onPlayingChange);
    const status = player.addListener("statusChange", onStatusChange);
    // sourceLoad carries the duration and track geometry — reading the player's properties in
    // render made the Expo module convert the native array on every open.
    const loaded = player.addListener(
      "sourceLoad",
      (payload: {
        duration: number;
        availableVideoTracks: Array<{ size: { width: number; height: number } }>;
      }) => {
        setSource({
          player,
          duration: payload.duration > 0 ? payload.duration : undefined,
          trackSize: payload.availableVideoTracks[0]?.size,
        });
      },
    );
    return () => {
      playing.remove();
      status.remove();
      loaded.remove();
    };
  }, [player]);

  // Clip length and track size arrive with sourceLoad and stay set — a status gate would drop
  // the badge once ExoPlayer maps STATE_ENDED back to idle.
  const { duration, trackSize } = current;
  const measured =
    trackSize !== undefined && trackSize.height > 0
      ? trackSize.width / trackSize.height
      : undefined;
  useEffect(() => {
    if (measured !== undefined) {
      rememberAspect(src, measured);
    }
  }, [src, measured]);
  const remaining = duration === undefined ? undefined : Math.max(0, duration - currentTime);

  // The badge counts down while the preview plays; paused, ended or not yet started it shows
  // the clip's duration so it appears as soon as metadata is known, even with autoplay off.
  const shown = isPlaying && remaining !== undefined && remaining > 0 ? remaining : duration;

  // Without declared dimensions a 16:9 placeholder holds the slot until sourceLoad reports the real
  // video track size; the cache makes that a one-time reflow.
  const boxRatio = aspectRatio ?? knownAspect(src) ?? measured ?? FALLBACK_ASPECT_RATIO;
  return (
    // The invisible sizer holds the box at width/ratio and `maxHeight` clips the visible box —
    // every child is absolutely pinned, so the first frame already has the capped height.
    <RNView style={[containerStyle, { maxHeight: MEDIA_MAX_HEIGHT }]}>
      <RNView pointerEvents="none" style={{ aspectRatio: boxRatio, width: "100%" }} />
      <UniVideoView
        player={player}
        nativeControls={onPress === undefined}
        contentFit={onPress === undefined ? "contain" : "cover"}
        // A SurfaceView composites above the app's own UI on Android, so the badge and tap
        // overlay underneath it never paint. TextureView stays inside the view hierarchy.
        surfaceType="textureView"
        accessibilityLabel={accessibilityLabel}
        className="absolute inset-0 size-full"
        testID={testID}
        onFirstFrameRender={() => {
          setFirstFramePlayer(player);
        }}
      />
      {poster !== undefined && !firstFrame ? (
        <Image
          src={poster}
          alt=""
          contentFit="cover"
          className="absolute inset-0 size-full"
          testID={testID === undefined ? undefined : `${testID}-poster`}
        />
      ) : null}
      {onPress === undefined ? null : (
        <Pressable
          feedback="surface"
          accessibilityLabel={accessibilityLabel}
          className="absolute inset-0"
          onPress={onPress}
          testID={testID === undefined ? undefined : `${testID}-open`}
        >
          {shown !== undefined && shown > 0 ? (
            <View className="bg-scrim-badge absolute inset-s-2 bottom-2 rounded-full px-1.5 py-0.5">
              <Text
                className="text-on-scrim text-xs font-semibold"
                testID={testID === undefined ? undefined : `${testID}-remaining`}
              >
                {formatMediaTime(shown, "up")}
              </Text>
            </View>
          ) : null}
        </Pressable>
      )}
      {muted && isPlaying && !claimed ? (
        <View className="absolute inset-e-2 bottom-2">
          <IconButton
            variant="glass"
            icon="speaker-high"
            accessibilityLabel={strings.unmute}
            testID={testID === undefined ? undefined : `${testID}-unmute`}
            onPress={() => {
              playerRef.current.muted = false;
              claimByUser();
            }}
          />
        </View>
      ) : null}
    </RNView>
  );
}
