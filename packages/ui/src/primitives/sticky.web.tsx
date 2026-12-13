import type { ReactElement } from "react";

import { useCn } from "../provider/ui-hooks";
import type { StickyProps } from "./sticky.types";

export function Sticky({ children, className, testID }: StickyProps): ReactElement {
  const cn = useCn();
  return (
    <div className={cn("mv z-header sticky top-0", className)} data-testid={testID}>
      {children}
    </div>
  );
}
