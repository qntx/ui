import { use } from "react";
import type { ReactElement, ReactNode } from "react";
import { GestureDetector, useNativeGesture } from "react-native-gesture-handler";
import type { NativeGesture, PanGesture } from "react-native-gesture-handler";

import { TextAncestorContext } from "../primitives/text-ancestor";
import { ScrollReset } from "../scroll/scroll-reset";
import type { GestureBoundaryProps } from "./gesture-boundary.types";
import { GestureContext } from "./gesture-context";

type Relations = { PanGestureHandler: PanGesture; NativeViewGestureHandler: NativeGesture };

function validate<K extends keyof Relations>(
  gesture: unknown,
  type: K,
): asserts gesture is Relations[K] | undefined {
  if (
    gesture !== undefined &&
    (typeof gesture !== "object" ||
      gesture === null ||
      !("type" in gesture) ||
      gesture.type !== type ||
      "handlerTags" in gesture ||
      !("handlerTag" in gesture) ||
      typeof gesture.handlerTag !== "number" ||
      !Number.isSafeInteger(gesture.handlerTag) ||
      gesture.handlerTag <= 0)
  ) {
    throw new TypeError("Invalid gesture relation");
  }
}

/** Prioritize horizontal drags and scrubs over the nearest supplied competitors. */
export function GestureBoundary({ pan, pager, children }: GestureBoundaryProps): ReactNode {
  validate(pan, "PanGestureHandler");
  validate(pager, "NativeViewGestureHandler");
  const parent = use(GestureContext);
  return (
    <GestureContext value={{ pan: pan ?? parent?.pan, pager: pager ?? parent?.pager }}>
      {children}
    </GestureContext>
  );
}

export function HorizontalScrollGesture({
  pan,
  children,
}: {
  pan: PanGesture | undefined;
  children: ReactElement;
}): ReactElement {
  const gesture = useNativeGesture({ enabled: pan !== undefined, block: pan });
  return <GestureDetector gesture={gesture}>{children}</GestureDetector>;
}

export function OverlayReset({ children }: { children: ReactNode }): ReactElement {
  return (
    <GestureContext value={undefined}>
      <TextAncestorContext value={false}>
        <ScrollReset>{children}</ScrollReset>
      </TextAncestorContext>
    </GestureContext>
  );
}
