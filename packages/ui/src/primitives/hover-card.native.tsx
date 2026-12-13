import type { ReactNode } from "react";

import type { HoverCardProps } from "./hover-card.types";

export function HoverCard({ trigger }: HoverCardProps): ReactNode {
  return trigger;
}
