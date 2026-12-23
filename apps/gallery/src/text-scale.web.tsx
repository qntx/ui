import type { ReactElement } from "react";

import { typography } from "@qntx/ui-tokens";

import type { TextScaleFrameProps } from "./text-scale.types";

// WCAG 200% text resize.
const WEB_TEXT_SCALE = 2;

export const LARGEST_TEXT_SCALE_VARS = Object.fromEntries(
  Object.entries(typography).flatMap(([name, entry]) => [
    [`--text-${name}`, `${entry.size * WEB_TEXT_SCALE}px`],
    [`--text-${name}--line-height`, `${entry.lineHeight * WEB_TEXT_SCALE}px`],
  ]),
);

/** Scales every `text-*` token inside the frame by overriding the CSS custom properties. */
export function TextScaleFrame({ scale, children }: TextScaleFrameProps): ReactElement {
  return (
    <div style={{ display: "contents", ...(scale === "largest" ? LARGEST_TEXT_SCALE_VARS : {}) }}>
      {children}
    </div>
  );
}
