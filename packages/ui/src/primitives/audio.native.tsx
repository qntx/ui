import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactElement } from "react";

import { playback } from "../media/playback";
import type { PlaybackTarget } from "../media/playback";
import { AudioRow } from "./audio-row";
import type { AudioProps } from "./audio.types";

/**
 * The voice-note player row — the same controls the native side draws over a hidden media element:
 * tonal play/pause, a scrubber that seeks only on commit, and `m:ss / m:ss`.
 */
export function Audio({ src, onError, className, testID }: AudioProps): ReactElement {
  const player = useAudioPlayer(src, { updateInterval: 250 });
  const status = useAudioPlayerStatus(player);
  const playerRef = useRef(player);
  const claimedRef = useRef(false);

  const [target] = useState<PlaybackTarget>(() => ({
    play: () => {
      playerRef.current.play();
    },
    pause: () => {
      playerRef.current.pause();
    },
  }));

  // expo-audio releases the previous player in a passive effect on `src` change, so the ref
  // must already point at the new player — layout effects run first.
  useLayoutEffect(() => {
    playerRef.current = player;
  }, [player]);

  const { playing } = status;
  const duration = status.isLoaded && Number.isFinite(status.duration) ? status.duration : 0;
  const currentTime = duration > 0 ? Math.min(status.currentTime, duration) : status.currentTime;
  // While scrubbing, the bar and label show the dragged position; the player seeks once,
  // on release — never per move.
  const [scrubValue, setScrubValue] = useState<number | undefined>(undefined);

  // Audio only ever plays on a user action, so any playing state means this target holds the
  // claim; losing it (pause, end, or a coordinator-initiated pause) releases the claim.
  useEffect(() => {
    if (playing && !claimedRef.current) {
      claimedRef.current = true;
      playback.claim(target);
    } else if (!playing && claimedRef.current) {
      claimedRef.current = false;
      playback.release(target);
    }
  }, [playing, target]);

  const { error } = status;
  useEffect(() => {
    if (error !== null) {
      onError?.();
    }
  }, [error, onError]);

  // expo-audio releases the player in a passive cleanup on unmount; unregistering in a layout
  // cleanup keeps the coordinator from pausing an already-released player.
  useLayoutEffect(
    () => () => {
      playback.withdraw(target);
      playback.release(target);
    },
    [target],
  );

  return (
    <AudioRow
      playing={playing}
      position={scrubValue ?? currentTime}
      duration={duration}
      disabled={duration === 0}
      onToggle={() => {
        if (playing) {
          playerRef.current.pause();
        } else {
          playerRef.current.play();
        }
      }}
      onScrubChange={setScrubValue}
      onScrubCommit={(next) => {
        void playerRef.current.seekTo(next);
        setScrubValue(undefined);
      }}
      className={className}
      testID={testID}
    />
  );
}
