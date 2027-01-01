import { useId, useState } from "react";
import type { ReactElement } from "react";

import { useStillFrame } from "../primitives/still-frame";
import { useCn } from "../provider/ui-hooks";
import { EmojiAlt } from "./emoji-alt";
import type { EmojiImageProps } from "./emoji-image.types";
import { EMOJI_BOX_CLASS, EMOJI_SIZE_PX } from "./emoji-size";
import { safeEmojiUrl } from "./emoji-url";
import { useAnimated } from "./use-animated";

type EmojiImageFrameProps = {
  readonly activeSrc: string;
  readonly alt: string;
  readonly size: NonNullable<EmojiImageProps["size"]>;
  readonly playing: boolean;
  readonly decorative: boolean;
  readonly needsCanvasFreeze: boolean;
  readonly boxPx: number;
  readonly onOpen: EmojiImageProps["onOpen"];
  readonly onLoad: EmojiImageProps["onLoad"];
  readonly onError: EmojiImageProps["onError"];
  readonly className: EmojiImageProps["className"];
  readonly testID: EmojiImageProps["testID"];
};

function EmojiImageFrame({
  activeSrc,
  alt,
  size,
  playing,
  decorative,
  needsCanvasFreeze,
  boxPx,
  onOpen,
  onLoad,
  onError,
  className,
  testID,
}: EmojiImageFrameProps): ReactElement {
  const cn = useCn();
  const [failedSrc, setFailedSrc] = useState(false);
  const { bindImage, bindCanvas, frame, failed, handleLoad, handleError } = useStillFrame(
    !needsCanvasFreeze,
    boxPx,
    boxPx,
  );

  if (failedSrc || failed) {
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
        onLoad={
          needsCanvasFreeze || onLoad !== undefined
            ? () => {
                if (needsCanvasFreeze) {
                  handleLoad();
                }
                onLoad?.();
              }
            : undefined
        }
        onError={() => {
          if (needsCanvasFreeze) {
            handleError();
          }
          setFailedSrc(true);
          onError?.();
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
        onClick={(event) => {
          event.stopPropagation();
          onOpen();
        }}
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

/** Custom/pack emoji image with reduced-motion freezing, slot gating, and `EmojiAlt` fallback. */
export function EmojiImage({
  src,
  stillSrc,
  alt,
  size = "md",
  animate = false,
  decorative = false,
  onOpen,
  onLoad,
  onError,
  className,
  testID,
}: EmojiImageProps): ReactElement {
  const slotId = useId();
  const safeSrc = safeEmojiUrl(src);
  const safeStill = safeEmojiUrl(stillSrc);
  const playing = useAnimated(slotId, animate && safeSrc !== undefined);
  const boxPx = EMOJI_SIZE_PX[size];
  const needsCanvasFreeze = animate && !playing && safeStill === undefined && safeSrc !== undefined;

  const activeSrc = playing ? safeSrc : (safeStill ?? safeSrc);
  if (activeSrc === undefined) {
    return <EmojiAlt alt={alt} size={size} className={className} testID={testID} />;
  }

  return (
    <EmojiImageFrame
      key={activeSrc}
      activeSrc={activeSrc}
      alt={alt}
      size={size}
      playing={playing}
      decorative={decorative}
      needsCanvasFreeze={needsCanvasFreeze}
      boxPx={boxPx}
      onOpen={onOpen}
      onLoad={onLoad}
      onError={onError}
      className={className}
      testID={testID}
    />
  );
}
