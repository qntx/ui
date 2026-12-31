import type { ReactElement } from "react";

import { useCn } from "../provider/ui-hooks";
import type { CardProps } from "./card.types";
import { SquircleView } from "./squircle-view";
import { View } from "./view";

/** The timeline card surface: large radius, borderless by default with high-contrast edge. */
const FEED = "bg-card rounded-card";

/** The inset-grouped card surface: continuous corner, clipped, borderless by default. */
const GROUP = "bg-card overflow-hidden rounded-xl";

/** Opt-in hairline outer outline for cards placed on flat matching surfaces. */
const OUTLINED = "border-line native:border-hairline web:border";

/**
 * The one card surface. Every card in the product is one of two kinds — the feed card or the inset
 * group — so the surface classes live here exactly once; callers pass layout only.
 */
export function Card({ kind, outlined, className, children, testID }: CardProps): ReactElement {
  const cn = useCn();
  const Host = kind === "group" ? SquircleView : View;
  const surface = kind === "group" ? GROUP : FEED;
  return (
    <Host
      className={cn(surface, outlined === true ? OUTLINED : "web:contrast-edge", className)}
      testID={testID}
    >
      {children}
    </Host>
  );
}
