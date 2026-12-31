import { useId, useState } from "react";
import type { ReactElement } from "react";

import { useStillFrame } from "../primitives/still-frame";
import { useCn } from "../provider/ui-hooks";
import { EmojiAlt } from "./emoji-alt";
import type { EmojiImageProps } from "./emoji-image.types";
import { EMOJI_BOX_CLASS, EMOJI_SIZE_PX } from "./emoji-size";
import { safeEmojiUrl } from "./emoji-url";
import { useAnimated } from "./use-animated";

/** Custom/pack emoji image with reduced-motion freezing, slot gating, and `EmojiAlt` fallback. */
export function EmojiImage({
  src,
  stillSrc,
  alt,
  size = "md",
  animate = false,
  decorative = false,
  onOpen,
  className,
  testID,
}: EmojiImageProps): ReactElement {
  const cn = useCn();
  const slotId = useId();
  const safeSrc = safeEmojiUrl(src);
  const safeStill = safeEmojiUrl(stillSrc);
  const [failedSrc, setFailedSrc] = useState<string | undefined>(undefined);
  const playing = useAnimated(slotId, animate && safeSrc !== undefined);
  const boxPx = EMOJI_SIZE_PX[size];
  const needsCanvasFreeze = animate && !playing && safeStill === undefined && safeSrc !== undefined;
  const { bindImage, bindCanvas, frame, failed, handleLoad, handleError } = useStillFrame(
    !needsCanvasFreeze,
    boxPx,
    boxPx,
  );

  const activeSrc = playing ? safeSrc : (safeStill ?? safeSrc);
  if (activeSrc === undefined || failedSrc === activeSrc || failed) {
    return <EmojiAlt alt={alt} size={size} className={className} testID={testID} />;
  }

  const boxClass = cn(
    "inline-flex shrink-0 items-center justify-center overflow-hidden align-middle",
    EMOJI_BOX_CLASS[size],
    className,
  );
  const imgElement = (
    <>
      <img
        ref={needsCanvasFreeze ? bindImage : undefined}
        src={activeSrc}
        alt={decorative ? "" : alt}
        decoding="async"
        draggable={false}
        onLoad={needsCanvasFreeze ? handleLoad : undefined}
        onError={() => {
          if (needsCanvasFreeze) {
            handleError();
          }
          setFailedSrc(activeSrc);
        }}
        className={cn("size-full object-contain", needsCanvasFreeze && frame.width > 0 && "hidden")}
      />
      {needsCanvasFreeze && frame.width > 0 ? (
        <canvas
          ref={bindCanvas}
          width={frame.width}
          height={frame.height}
          aria-hidden={decorative ? true : undefined}
          role={decorative ? undefined : "img"}
          aria-label={decorative ? undefined : alt}
          className="size-full object-contain"
        />
      ) : null}
    </>
  );

  if (onOpen !== undefined) {
    return (
      <button
        type="button"
        data-slot="emoji-image"
        data-animated={playing ? "true" : undefined}
        data-still={playing ? undefined : "true"}
        data-testid={testID}
        aria-label={decorative ? undefined : alt}
        aria-hidden={decorative ? true : undefined}
        onClick={onOpen}
        className={cn(boxClass, "cursor-pointer border-0 bg-transparent p-0")}
      >
        {imgElement}
      </button>
    );
  }

  return (
    <span
      data-slot="emoji-image"
      data-animated={playing ? "true" : undefined}
      data-still={playing ? undefined : "true"}
      data-testid={testID}
      aria-hidden={decorative ? true : undefined}
      className={boxClass}
    >
      {imgElement}
    </span>
  );
}
