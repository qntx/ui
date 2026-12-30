import type { ReactNode } from "react";

import { ScrollInsetContext } from "./scroll-context";

/** Net bottom clearance after safe-area and keyboard overlap, in host layout units. */
export function ScrollInset({
  bottom,
  children,
}: {
  bottom: number;
  children: ReactNode;
}): ReactNode {
  if (!Number.isFinite(bottom) || bottom < 0) {
    throw new RangeError("Invalid scroll inset");
  }
  return <ScrollInsetContext value={bottom}>{children}</ScrollInsetContext>;
}
