import type { ReactElement } from "react";

import type { HoverCardProps } from "./hover-card.types";

export function HoverCard({ trigger }: HoverCardProps): ReactElement {
  return <>{trigger}</>;
}
