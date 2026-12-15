import type { ReactElement } from "react";

import { useCn } from "../provider/ui-hooks";
import { Glass } from "./glass";
import type { GlassSurfaceProps } from "./glass-surface.types";

/** Floating glass surface on the web: the shared `glass` background plus a backdrop blur. */
export function GlassSurface({
  className,
  children,
  blur = true,
  testID,
}: GlassSurfaceProps): ReactElement {
  const cn = useCn();
  if (!blur) {
    // Over an already-blurred backdrop (the clipped feed panel) a second sampling pass reads
    // only the rooted backdrop — draw the tint alone.
    return (
      <div className={cn("mv", "bg-glass", className)} data-testid={testID}>
        {children}
      </div>
    );
  }
  return (
    <Glass className={className} testID={testID}>
      {children}
    </Glass>
  );
}
