import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { ReactElement } from "react";

import { knownAspect, rememberAspect } from "../media/aspect-cache";
import { formatMediaTime } from "../media/format-time";
import { playback } from "../media/playback";
import type { PlaybackTarget } from "../media/playback";
import { MEDIA_MAX_HEIGHT } from "../media/size";
import { useCn } from "../provider/ui-hooks";
import type { VideoProps } from "./video.types";

/** Topmost-visible autoplay candidate wins; the ratio matches the native List's 50% threshold. */
const VISIBILITY_THRESHOLD = 0.5;

type CoordinatorDesire = "play" | "pause";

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
  const videoRef = useRef<HTMLVideoElement>(null);
  // Clip length once metadata is known, the countdown while playing, and whether it plays.
  const [duration, setDuration] = useState<number>();
  const [remaining, setRemaining] = useState<number>();
  const [playing, setPlaying] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  // What the coordinator last asked this element to do. Play/pause events matching that desire are
  // coordinator-driven; anything else is user intent. Every event consumes the value so a stale
  // desire can never swallow a later user action.
  const desiredRef = useRef<CoordinatorDesire | undefined>(undefined);
  // Whether the user currently owns playback of this video (claimed via play/unmute).
  const [claimed, setClaimed] = useState(false);
  const claimedRef = useRef(false);
  const lastVisibility = useRef({ visible: false, rank: 0 });
  const [measured, setMeasured] = useState<number>();

  const playOrWithdraw = async (el: HTMLVideoElement, self: PlaybackTarget): Promise<void> => {
    try {
      await el.play();
    } catch {
      // Autoplay was blocked: leave the candidate pool so arbitration can move on.
      if (desiredRef.current === "play") {
        desiredRef.current = undefined;
      }
      playback.withdraw(self);
    }
  };

  const [target] = useState<PlaybackTarget>(() => ({
    play() {
      desiredRef.current = "play";
      const el = videoRef.current;
      if (el !== null) {
        void playOrWithdraw(el, this);
      }
    },
    pause() {
      desiredRef.current = "pause";
      videoRef.current?.pause();
    },
  }));

  const claimByUser = (): void => {
    claimedRef.current = true;
    setClaimed(true);
    playback.claim(target);
  };

  const stoppedByUser = (): void => {
    claimedRef.current = false;
    setClaimed(false);
    playback.release(target);
  };

  const syncAutoplay = useEffectEvent((isVisible: boolean, rank: number): void => {
    if (isVisible && autoplay === true) {
      playback.offer(target, rank);
    } else {
      playback.withdraw(target);
    }
  });

  const onVisibility = useEffectEvent((isVisible: boolean, rank: number): void => {
    lastVisibility.current = { visible: isVisible, rank };
    syncAutoplay(isVisible, rank);
    if (!isVisible && claimedRef.current) {
      desiredRef.current = "pause";
      videoRef.current?.pause();
      claimedRef.current = false;
      setClaimed(false);
      playback.release(target);
    }
  });

  useEffect(() => {
    const container = containerRef.current;
    if (container === null || typeof IntersectionObserver !== "function") {
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1);
        if (entry === undefined) {
          return;
        }
        onVisibility(
          entry.intersectionRatio >= VISIBILITY_THRESHOLD,
          entry.boundingClientRect.top + window.scrollY,
        );
      },
      { threshold: [0, VISIBILITY_THRESHOLD, 1] },
    );
    observer.observe(container);
    return () => {
      observer.disconnect();
    };
  }, []);

  // Re-arbitrate when `autoplay` toggles while the element is still visible (the observer only
  // fires on intersection changes).
  useEffect(() => {
    if (!lastVisibility.current.visible) {
      return;
    }
    if (autoplay === true) {
      playback.offer(target, lastVisibility.current.rank);
    } else {
      playback.withdraw(target);
    }
  }, [autoplay, target]);

  useEffect(
    () => () => {
      playback.withdraw(target);
      playback.release(target);
    },
    [target],
  );

  // React's `muted` prop is unreliable across browsers; keep the DOM property in sync directly.
  const muted = autoplay === true && !claimed;
  useEffect(() => {
    const el = videoRef.current;
    if (el !== null) {
      el.muted = muted;
    }
  }, [muted]);

  // Without declared dimensions a 16:9 placeholder holds the slot until metadata reports the real size;
  // the cache makes that a one-time reflow.
  const boxRatio = aspectRatio ?? knownAspect(src) ?? measured ?? 16 / 9;
  // The badge counts down while the preview plays; paused, ended or not yet started it shows
  // the clip's duration so it appears as soon as metadata is known, even with autoplay off.
  const shown = playing && remaining !== undefined ? remaining : duration;

  return (
    <div
      ref={containerRef}
      className={cn("relative overflow-hidden", className)}
      style={{ maxHeight: MEDIA_MAX_HEIGHT }}
    >
      {/* The invisible sizer holds the box at width/ratio; `maxHeight` clips the visible box. */}
      <div aria-hidden style={{ aspectRatio: boxRatio, width: "100%" }} />
      <video
        ref={videoRef}
        src={src}
        controls={onPress === undefined}
        playsInline
        preload="metadata"
        muted={muted}
        poster={poster}
        loop={loop}
        aria-label={accessibilityLabel}
        data-testid={testID}
        className={cn(
          "absolute inset-0 size-full",
          onPress === undefined ? "object-contain" : "object-cover",
        )}
        onPlay={() => {
          setPlaying(true);
          const desired = desiredRef.current;
          desiredRef.current = undefined;
          if (desired === "play") {
            return;
          }
          claimByUser();
        }}
        onPause={() => {
          setPlaying(false);
          const desired = desiredRef.current;
          desiredRef.current = undefined;
          if (desired === "pause") {
            return;
          }
          stoppedByUser();
        }}
        onEnded={() => {
          setPlaying(false);
          desiredRef.current = undefined;
          stoppedByUser();
        }}
        onVolumeChange={() => {
          const el = videoRef.current;
          if (el !== null && !el.muted) {
            claimByUser();
          }
        }}
        onLoadedMetadata={(event) => {
          const video = event.currentTarget;
          if (video.videoHeight > 0) {
            const ratio = video.videoWidth / video.videoHeight;
            setMeasured(ratio);
            rememberAspect(src, ratio);
          }
          if (video.duration > 0) {
            setDuration(video.duration);
          }
        }}
        onTimeUpdate={(event) => {
          const video = event.currentTarget;
          if (video.duration > 0) {
            setRemaining(Math.max(0, video.duration - video.currentTime));
          }
        }}
        onError={onError}
      />
      {onPress === undefined ? null : (
        <button
          type="button"
          aria-label={accessibilityLabel}
          className="absolute inset-0"
          data-presses-surface=""
          data-testid={testID === undefined ? undefined : `${testID}-open`}
          onClick={onPress}
        >
          {shown !== undefined && shown > 0 ? (
            <span
              className="bg-scrim-badge text-on-scrim absolute inset-s-2 bottom-2 rounded-full px-1.5 py-0.5 text-xs font-semibold"
              data-testid={testID === undefined ? undefined : `${testID}-remaining`}
            >
              {formatMediaTime(shown, "up")}
            </span>
          ) : null}
        </button>
      )}
    </div>
  );
}
