import type { ReactElement } from "react";

import { LARGEST_TEXT_SCALE_VARS } from "./text-scale-vars";
import type { TextScaleFrameProps } from "./text-scale.types";

/** Scales every `text-*` token inside the frame by overriding the CSS custom properties. */
export function TextScaleFrame({ scale, children }: TextScaleFrameProps): ReactElement {
  return (
    <div style={{ display: "contents", ...(scale === "largest" ? LARGEST_TEXT_SCALE_VARS : {}) }}>
      {children}
    </div>
  );
}
