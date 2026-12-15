import type { ReactElement } from "react";

import { useCn } from "../provider/ui-hooks";
import type { CardProps } from "./card.types";
import { SquircleView } from "./squircle-view";
import { View } from "./view";

/** The timeline card surface: large radius, the edge treatment drawing the border on wide web. */
const FEED = "bg-card rounded-card web:card-edge";

/** The inset-grouped card surface: continuous corner, hairline border, content clipped. */
const GROUP = "bg-card border-line native:border-hairline web:border overflow-hidden rounded-xl";

/**
 * The one card surface. Every card in the product is one of two kinds — the feed card or the inset
 * group — so the surface classes live here exactly once; callers pass layout only.
 */
export function Card({ kind, className, children, testID }: CardProps): ReactElement {
  const cn = useCn();
  const Host = kind === "group" ? SquircleView : View;
  const surface = kind === "group" ? GROUP : FEED;
  return (
    <Host className={cn(surface, className)} testID={testID}>
      {children}
    </Host>
  );
}
