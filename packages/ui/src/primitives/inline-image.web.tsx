import type { KeyboardEvent, MouseEvent, ReactElement } from "react";

import { useReducedMotion } from "../hooks/use-reduced-motion";
import type { InlineImageProps } from "./inline-image.types";
import { useStillFrame } from "./still-frame.web";

const INLINE_SIZE = 24;

/**
 * An image flowing inside a `Text` at line height — used for custom emoji. The still path draws the
 * first frame onto a canvas; `onOpen` turns the inline image into a button that swallows the click
 * so it does not bubble to the note's own press handling. A dead source reads as its alt.
 */
export function InlineImage({ src, alt, animate, onOpen, testID }: InlineImageProps): ReactElement {
  const motionAllowed = !useReducedMotion();
  const playing = animate === true && motionAllowed;
  const { bindImage, bindCanvas, frame, failed, handleLoad, handleError } = useStillFrame(
    playing,
    INLINE_SIZE,
  );
  if (failed) {
    return (
      <span data-testid={testID} className="text-muted">
        {alt}
      </span>
    );
  }
  const open =
    onOpen === undefined
      ? undefined
      : (event: MouseEvent<HTMLSpanElement>) => {
          event.stopPropagation();
          onOpen();
        };
  const keyOpen =
    onOpen === undefined
      ? undefined
      : (event: KeyboardEvent<HTMLSpanElement>) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            event.stopPropagation();
            onOpen();
          }
        };
  return (
    <span
      data-testid={testID}
      className="inline-block"
      style={{ height: "1.25em", verticalAlign: "-0.25em" }}
      {...(open === undefined ? {} : { onClick: open })}
      {...(keyOpen === undefined ? {} : { onKeyDown: keyOpen })}
      {...(onOpen === undefined ? { role: "img" } : { role: "button", tabIndex: 0 })}
      aria-label={alt}
    >
      <img
        ref={bindImage}
        src={src}
        alt={alt}
        draggable={false}
        onLoad={handleLoad}
        onError={handleError}
        style={{
          height: "100%",
          width: "auto",
          objectFit: "contain",
          display: playing ? "block" : "none",
        }}
      />
      {playing ? null : (
        <canvas
          ref={bindCanvas}
          width={frame.width}
          height={frame.height}
          style={{ height: "100%", width: "auto", display: "block" }}
          aria-hidden="true"
        />
      )}
    </span>
  );
}
