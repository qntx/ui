import { useEffect, useRef, useState } from "react";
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
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [scrubValue, setScrubValue] = useState<number | undefined>(undefined);

  const [target] = useState<PlaybackTarget>(() => ({
    play: () => {
      const el = audioRef.current;
      if (el !== null) {
        void tryPlay(el);
      }
    },
    pause: () => {
      audioRef.current?.pause();
    },
  }));

  // Audio never autoplays, so it only registers/unregisters with the coordinator.
  useEffect(
    () => () => {
      playback.withdraw(target);
      playback.release(target);
    },
    [target],
  );

  // Metadata can be loaded before the media listeners attach (instant cache hits leave no
  // `durationchange` to fire) — sync once on mount so the row never sticks at `0:00`.
  useEffect(() => {
    const el = audioRef.current;
    if (el !== null && Number.isFinite(el.duration) && el.duration > 0) {
      setDuration(el.duration);
    }
  }, []);

  return (
    <>
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        hidden
        data-testid={testID === undefined ? undefined : `${testID}-element`}
        onPlay={() => {
          playback.claim(target);
          setPlaying(true);
        }}
        onPause={() => {
          playback.release(target);
          setPlaying(false);
        }}
        onEnded={() => {
          playback.release(target);
          setPlaying(false);
        }}
        onTimeUpdate={(event) => {
          setPosition(event.currentTarget.currentTime);
        }}
        onDurationChange={(event) => {
          const next = event.currentTarget.duration;
          setDuration(Number.isFinite(next) ? next : 0);
        }}
        onError={onError}
      />
      <AudioRow
        playing={playing}
        position={scrubValue ?? position}
        duration={duration}
        disabled={duration === 0}
        onToggle={() => {
          const el = audioRef.current;
          if (el === null) {
            return;
          }
          if (playing) {
            el.pause();
          } else {
            void tryPlay(el);
          }
        }}
        onScrubChange={setScrubValue}
        onScrubCommit={(next) => {
          const el = audioRef.current;
          if (el !== null) {
            el.currentTime = next;
          }
          setPosition(next);
          setScrubValue(undefined);
        }}
        className={className}
        testID={testID}
      />
    </>
  );
}

async function tryPlay(el: HTMLAudioElement): Promise<void> {
  try {
    await el.play();
  } catch {
    // Interrupted plays (e.g. another target claiming) are expected.
  }
}
