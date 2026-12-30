import type { ReactElement, ReactNode } from "react";

import { TextAncestorContext } from "../primitives/text-ancestor";
import { ScrollReset } from "../scroll/scroll-reset";
import type { GestureBoundaryProps } from "./gesture-boundary.types";

/** Web scrolling and pointer arbitration remain browser-owned. */
export function GestureBoundary({ children }: GestureBoundaryProps): ReactNode {
  return children;
}

/** Portals leave the triggering text and scroll viewport but retain React context. */
export function OverlayReset({ children }: { children: ReactNode }): ReactElement {
  return (
    <TextAncestorContext value={false}>
      <ScrollReset>{children}</ScrollReset>
    </TextAncestorContext>
  );
}
