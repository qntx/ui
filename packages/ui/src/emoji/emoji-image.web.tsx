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
  readonly onLongPress: EmojiImageProps["onLongPress"];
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
  onLongPress,
  onLoad,
  onError,
  className,
  testID,
}: EmojiImageFrameProps): ReactElement {
  const cn = useCn();
  const [failedSrc, setFailedSrc] = useState(false);
  const interactive = onOpen !== undefined || onLongPress !== undefined;
  const { bindImage, bindCanvas, frame, failed, handleLoad, handleError } = useStillFrame(
    !needsCanvasFreeze,
    boxPx,
    boxPx,
  );

  if (failedSrc || failed) {
    return (
      <EmojiAlt
        alt={alt}
        size={size}
        decorative={!interactive && decorative}
        className={className}
        testID={testID}
      />
    );
  }

  const boxClass = cn(
    "inline-flex shrink-0 items-center justify-center overflow-hidden align-middle",
    EMOJI_BOX_CLASS[size],
    className,
  );
  const imgElement = (
    <>
      <img
        ref={bindImage}
        src={activeSrc}
        alt={decorative ? "" : alt}
        aria-hidden={decorative ? true : undefined}
        decoding="async"
        draggable={false}
        onLoad={(event) => {
          bindImage(event.currentTarget);
          handleLoad();
          onLoad?.();
        }}
        onError={() => {
          handleError();
          setFailedSrc(true);
          onError?.();
        }}
        className={cn("size-full object-contain", needsCanvasFreeze && "hidden")}
      />
      {needsCanvasFreeze && frame.width > 0 ? (
        <canvas
          ref={bindCanvas}
          width={frame.width}
          height={frame.height}
          aria-hidden={decorative || interactive ? true : undefined}
          role={decorative || interactive ? undefined : "img"}
          aria-label={decorative || interactive ? undefined : alt}
          className="size-full object-contain"
        />
      ) : null}
    </>
  );

  if (interactive) {
    return (
      <button
        type="button"
        data-slot="emoji-image"
        data-animated={playing ? "true" : undefined}
        data-still={playing ? undefined : "true"}
        data-testid={testID}
        aria-label={alt}
        onClick={
          onOpen === undefined
            ? undefined
            : (event) => {
                event.stopPropagation();
                onOpen();
              }
        }
        onContextMenu={
          onLongPress === undefined
            ? undefined
            : (event) => {
                event.preventDefault();
                event.stopPropagation();
                onLongPress();
              }
        }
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
  onLongPress,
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
  const needsCanvasFreeze = !playing && safeStill === undefined && safeSrc !== undefined;
  const interactive = onOpen !== undefined || onLongPress !== undefined;

  const activeSrc = playing ? safeSrc : (safeStill ?? safeSrc);
  if (activeSrc === undefined) {
    return (
      <EmojiAlt
        alt={alt}
        size={size}
        decorative={!interactive && decorative}
        className={className}
        testID={testID}
      />
    );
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
      onLongPress={onLongPress}
      onLoad={onLoad}
      onError={onError}
      className={className}
      testID={testID}
    />
  );
}
