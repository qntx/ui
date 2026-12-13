import type { ReactElement } from "react";

import type { TooltipProps } from "./tooltip.types";

export function Tooltip({ children }: TooltipProps): ReactElement {
  return <>{children}</>;
}
