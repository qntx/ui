import { useId, useLayoutEffect, useRef, useState } from "react";
import type { ReactElement } from "react";

import { useCn } from "../provider/ui-hooks";
import { resolveEmojiVisual } from "./emoji-resolve";
import { EMOJI_BOX_CLASS, EMOJI_TEXT_CLASS } from "./emoji-size";
import { safeEmojiUrl } from "./emoji-url";
import type { EmojiProps } from "./emoji.types";
import { useAnimated } from "./use-animated";
import { useEmojiAssets } from "./use-emoji-assets";
import { useEmojiResolution } from "./use-emoji-resolution";

/** Renders a Unicode emoji via injected assets, falling back cleanly to the system glyph. */
export function Emoji({
  glyph,
  alt,
  size = "md",
  animate = false,
  decorative = false,
  className,
  testID,
}: EmojiProps): ReactElement {
  const cn = useCn();
  const instanceId = useId();
  const assets = useEmojiAssets();
  const resolution = useEmojiResolution(glyph);
  const slotId = `${resolution?.type === "animated" ? resolution.key : glyph}:${instanceId}`;
  const durationMs = resolution?.type === "animated" ? resolution.animated.durationMs : undefined;
  const animatedCandidate =
    resolution?.type === "animated" && assets !== undefined
      ? safeEmojiUrl(assets.animated(resolution.animated.sha256))
      : undefined;
  const [failedAnimSrc, setFailedAnimSrc] = useState<string | undefined>(undefined);
  const [failedStillSrc, setFailedStillSrc] = useState<string | undefined>(undefined);
  const [replayNonce, setReplayNonce] = useState(0);
  const imgRef = useRef<HTMLImageElement>(null);
  const lastRestartGenRef = useRef(0);
  const canAnimate =
    animate && animatedCandidate !== undefined && failedAnimSrc !== animatedCandidate;
  const { playing, generation, notifyLoaded } = useAnimated(slotId, canAnimate, {
    durationMs,
    replayNonce,
  });
  const canReplay = canAnimate && !decorative;
  const replay = (): void => {
    setReplayNonce((n) => n + 1);
  };

  const label = alt ?? glyph;
  const visual = resolveEmojiVisual(glyph, resolution, assets, playing, undefined);
  const isFailed =
    visual.kind === "image" && (failedAnimSrc === visual.src || failedStillSrc === visual.src);
  const showImage = visual.kind === "image" && !isFailed;
  const broken = isFailed;
  const animatedSrc = visual.kind === "image" && visual.animated ? visual.src : undefined;

  useLayoutEffect(() => {
    if (animatedSrc === undefined || replayNonce === 0 || generation === 0) {
      return;
    }
    if (lastRestartGenRef.current === generation) {
      return;
    }
    const img = imgRef.current;
    if (img === null) {
      return;
    }
    lastRestartGenRef.current = generation;
    // WebKit shares decoded BitmapImage state across remounted <img> nodes at the same URL;
    // resetting src on the mounted element forces frame 0 restart with zero extra network hits.
    img.removeAttribute("src");
    img.getBoundingClientRect();
    img.setAttribute("src", animatedSrc);
  }, [animatedSrc, generation, replayNonce]);

  if (showImage) {
    const imgNode = (
      <img
        ref={imgRef}
        src={visual.src}
        alt={decorative ? "" : label}
        decoding={visual.animated ? "sync" : "async"}
        draggable={false}
        onLoad={visual.animated ? notifyLoaded : undefined}
        onError={() => {
          if (visual.animated) {
            setFailedAnimSrc(visual.src);
          } else {
            setFailedStillSrc(visual.src);
          }
        }}
        className="size-full object-contain"
      />
    );
    const boxClass = cn(
      "inline-flex shrink-0 items-center justify-center overflow-hidden align-middle",
      EMOJI_BOX_CLASS[size],
      className,
    );
    if (canReplay) {
      return (
        // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- decorative replay only; keyboard interaction belongs to the enclosing control
        <span
          data-slot="emoji"
          data-animated={visual.animated ? "true" : undefined}
          data-still={visual.animated ? undefined : "true"}
          data-testid={testID}
          onClick={replay}
          className={boxClass}
        >
          {imgNode}
        </span>
      );
    }
    return (
      <span
        data-slot="emoji"
        data-animated={visual.animated ? "true" : undefined}
        data-still={visual.animated ? undefined : "true"}
        data-testid={testID}
        aria-hidden={decorative ? true : undefined}
        className={boxClass}
      >
        {imgNode}
      </span>
    );
  }

  const glyphClass = cn(
    "inline-flex shrink-0 items-center justify-center align-middle leading-none",
    EMOJI_BOX_CLASS[size],
    EMOJI_TEXT_CLASS[size],
    className,
  );
  if (canReplay) {
    return (
      // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- decorative replay only; keyboard interaction belongs to the enclosing control
      <span
        data-slot="emoji"
        data-still="true"
        data-broken={broken ? "true" : undefined}
        data-testid={testID}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- glyph fallback text has no <img> element
        role="img"
        aria-label={label}
        onClick={replay}
        className={glyphClass}
      >
        {glyph}
      </span>
    );
  }

  return (
    <span
      data-slot="emoji"
      data-still="true"
      data-broken={broken ? "true" : undefined}
      data-testid={testID}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : label}
      aria-hidden={decorative ? true : undefined}
      className={glyphClass}
    >
      {glyph}
    </span>
  );
}
