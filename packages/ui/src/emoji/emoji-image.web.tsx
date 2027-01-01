import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent, ReactElement, RefCallback } from "react";

import { useStillFrame } from "../primitives/still-frame";
import { useCn } from "../provider/ui-hooks";
import { EmojiAlt } from "./emoji-alt";
import type { EmojiImageProps } from "./emoji-image.types";
import { EMOJI_BOX_CLASS, EMOJI_SIZE_PX } from "./emoji-size";
import { safeEmojiUrl } from "./emoji-url";
import { useAnimated } from "./use-animated";

function measureHostBox(
  node: HTMLElement | undefined,
  fallback: number,
): { readonly width: number; readonly height: number } {
  if (node === undefined) {
    return { width: fallback, height: fallback };
  }
  const rect = node.getBoundingClientRect();
  const width = rect.width > 0 ? rect.width : node.clientWidth;
  const height = rect.height > 0 ? rect.height : node.clientHeight;
  return {
    width: width > 0 ? width : fallback,
    height: height > 0 ? height : fallback,
  };
}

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
  const hostRef = useRef<HTMLElement | undefined>(undefined);
  const [host, setHost] = useState<HTMLElement | undefined>(undefined);
  const [box, setBox] = useState({ width: boxPx, height: boxPx });
  const [failedSrc, setFailedSrc] = useState(false);
  const interactive = onOpen !== undefined || onLongPress !== undefined;
  const { bindImage, bindCanvas, frame, failed, handleLoad, handleError } = useStillFrame(
    !needsCanvasFreeze,
    box.width,
    box.height,
  );
  const bindHost: RefCallback<HTMLElement> = (node) => {
    const next = node ?? undefined;
    hostRef.current = next;
    setHost(next);
  };

  useEffect(() => {
    if (host === undefined) {
      return undefined;
    }
    const update = (): void => {
      const next = measureHostBox(host, boxPx);
      setBox((prev) => (prev.width === next.width && prev.height === next.height ? prev : next));
    };
    update();
    if (typeof ResizeObserver !== "function") {
      return undefined;
    }
    const observer = new ResizeObserver(update);
    observer.observe(host);
    return () => {
      observer.disconnect();
    };
  }, [boxPx, host]);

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
          const next = measureHostBox(hostRef.current, boxPx);
          setBox((prev) =>
            prev.width === next.width && prev.height === next.height ? prev : next,
          );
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
      {needsCanvasFreeze && frame.width > 0 && frame.height > 0 ? (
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

  const handleSecondaryKeyDown =
    onLongPress === undefined
      ? undefined
      : (event: KeyboardEvent<HTMLElement>): void => {
          if ((event.key === "F10" && event.shiftKey) || event.key === "ContextMenu") {
            event.preventDefault();
            event.stopPropagation();
            onLongPress();
          }
        };

  if (onOpen !== undefined) {
    return (
      <button
        ref={bindHost}
        type="button"
        data-slot="emoji-image"
        data-animated={playing ? "true" : undefined}
        data-still={playing ? undefined : "true"}
        data-testid={testID}
        aria-label={alt}
        onClick={(event) => {
          event.stopPropagation();
          onOpen();
        }}
        onContextMenu={
          onLongPress === undefined
            ? undefined
            : (event) => {
                event.preventDefault();
                event.stopPropagation();
                onLongPress();
              }
        }
        onKeyDown={handleSecondaryKeyDown}
        className={cn(boxClass, "cursor-pointer border-0 bg-transparent p-0")}
      >
        {imgElement}
      </button>
    );
  }

  if (onLongPress !== undefined) {
    return (
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- secondary context-menu host must stay out of button/click ownership inside PressableSurface
      <span
        ref={bindHost}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- wraps img/canvas/EmojiAlt fallback box, not a bare <img>
        role="img"
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- keyboard users need focus to invoke Shift+F10 / ContextMenu without turning this into a button
        tabIndex={0}
        data-slot="emoji-image"
        data-secondary-action=""
        data-animated={playing ? "true" : undefined}
        data-still={playing ? undefined : "true"}
        data-testid={testID}
        aria-label={alt}
        onContextMenu={(event) => {
          event.preventDefault();
          event.stopPropagation();
          onLongPress();
        }}
        onKeyDown={handleSecondaryKeyDown}
        className={cn(
          boxClass,
          "focus-visible:outline-ink focus-visible:outline-2 focus-visible:-outline-offset-2",
        )}
      >
        {imgElement}
      </span>
    );
  }

  return (
    <span
      ref={bindHost}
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
  const { playing } = useAnimated(slotId, animate && safeSrc !== undefined);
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
