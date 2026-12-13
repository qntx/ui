import type { ReactElement } from "react";

import type { SpacerProps } from "./spacer.types";

/** A fixed-height spacer — list footers that must reach a runtime-measured size. */
export function Spacer({ height, testID }: SpacerProps): ReactElement {
  return <div className="mv" style={{ height }} data-testid={testID} aria-hidden />;
}
