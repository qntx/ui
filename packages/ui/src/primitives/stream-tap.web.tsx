import { useEffect, useRef } from "react";
import type { ReactElement } from "react";

import type { StreamTapProps } from "./stream-tap.types";

/** The window a lone click waits before counting as a single tap — a `dblclick` inside it cancels. */
const SINGLE_TAP_MS = 250;

/**
 * The video surface's tap layer on web: click arms a 250ms timer for `onSingleTap`; a `dblclick`
 * inside the window cancels it and fires `onDoubleTap`. Overlay controls are siblings above this
 * layer, so their clicks never reach it.
 */
export function StreamTap({
  onSingleTap,
  onDoubleTap,
  children,
  testID,
}: StreamTapProps): ReactElement {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // Paging or backing out mid-window must not fire a single tap into an unmounted tree.
  useEffect(
    () => () => {
      clearTimeout(timer.current);
    },
    [],
  );
  return (
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events -- deliberately not focusable: it disambiguates pointer taps over the video surface, not a keyboard control
    <div
      className="absolute inset-0"
      data-testid={testID}
      onClick={() => {
        timer.current = setTimeout(() => {
          timer.current = undefined;
          onSingleTap();
        }, SINGLE_TAP_MS);
      }}
      onDoubleClick={(event) => {
        clearTimeout(timer.current);
        timer.current = undefined;
        const rect = event.currentTarget.getBoundingClientRect();
        onDoubleTap({ x: event.clientX - rect.left, y: event.clientY - rect.top });
      }}
    >
      {children}
    </div>
  );
}
