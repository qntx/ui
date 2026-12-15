import type { ReactElement } from "react";

import { useCn } from "../provider/ui-hooks";
import type { GlassProps } from "./glass.types";

/** Translucent blurred surface for sticky headers. */
export function Glass({ className, children, testID }: GlassProps): ReactElement {
  const cn = useCn();
  return (
    <div
      className={cn("mv", "bg-glass", className)}
      style={{ backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)" }}
      data-testid={testID}
    >
      {children}
    </div>
  );
}
