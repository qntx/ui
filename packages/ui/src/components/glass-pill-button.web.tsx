import type { ReactElement } from "react";

import type { GlassPillButtonProps } from "./glass-pill-button.types";
import { DrawnGlassPillButton } from "./glass-pill-drawn";

/** A capsule bar button (the Back pill); the web draws it. */
export function GlassPillButton(props: GlassPillButtonProps): ReactElement {
  return <DrawnGlassPillButton {...props} />;
}
