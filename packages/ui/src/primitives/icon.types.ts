import type { SFSymbol } from "sf-symbols-typescript";

import type { IconNode } from "../generated/icons.gen";
import type { IconName, IconSize } from "./icon-names";

export type { IconName, IconSize } from "./icon-names";
export type { IconNode, IconNodeTag } from "../generated/icons.gen";

/**
 * A product's own glyph, in the generated icon format: the `line` node set on a `grid`-unit
 * `viewBox`, an optional `fill` set for the active state, and the SF Symbol native SwiftUI chrome
 * (menus) shows for it.
 */
export type IconGlyph = {
  readonly viewBox: string;
  readonly grid: number;
  readonly line: ReadonlyArray<IconNode>;
  readonly fill?: ReadonlyArray<IconNode> | undefined;
  readonly sfSymbol?: SFSymbol | undefined;
};

/** A core icon by name, or a product glyph. */
export type IconSource = IconName | IconGlyph;

/**
 * The glyph leaf — a raw SVG at an explicit pixel box and stroke. `Icon` renders through it and
 * passes the context's color plus the optional label; `IconButton` sets its own geometry and never
 * labels it (the button owns the accessible name).
 */
export type IconShapeProps = {
  name: IconSource;
  /** The glyph's square pixel box. */
  px: number;
  /** Stroke weight at the glyph's own grid scale. */
  stroke: number;
  /** Swap to the fill variant where the icon registry defines one. */
  active?: boolean | undefined;
  /** Text-color class resolved to `currentColor`. */
  colorClassName?: string | undefined;
  mirrorInRtl?: boolean | undefined;
  /** A labelled shape exposes itself as an image; unlabelled stays hidden from assistive tech. */
  accessibilityLabel?: string | undefined;
  testID?: string | undefined;
};

export type IconProps = {
  name: IconSource;
  size?: IconSize | undefined;
  active?: boolean | undefined;
  className?: string | undefined;
  mirrorInRtl?: boolean | undefined;
  accessibilityLabel?: string | undefined;
  testID?: string | undefined;
};
