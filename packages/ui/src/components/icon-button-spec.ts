import { iconButton } from "../generated/tokens.gen";
import type { IconButtonSize, IconButtonTone, IconButtonVariant } from "./icon-button.types";

/**
 * IOS 26's system glass button style pads its label by 7.5pt per side. Measured on the iOS 27.2
 * simulator: a 29pt label renders as a 44pt glass control, unchanged at accessibility-XXXL.
 */
export const IOS_GLASS_BUTTON_LABEL_INSET = 7.5;

export type IconButtonGeometry = {
  /** The circle's diameter. */
  diameter: number;
  /** The glyph's pixel box and stroke weight. */
  glyph: { px: number; stroke: number };
  /** Extra press margin each side so the hit area stays 44pt. */
  hitSlop: number;
};

export function resolveIconButton(size: IconButtonSize): IconButtonGeometry {
  const entry = iconButton.sizes[size];
  return {
    diameter: entry.diameter,
    glyph: { px: entry.glyph, stroke: entry.stroke },
    hitSlop: Math.max(0, (iconButton.hitArea - entry.diameter) / 2),
  };
}

const ICON_BUTTON_TONE: Record<IconButtonTone, string> = {
  ink: "text-ink",
  muted: "text-icon-muted",
  "on-scrim": "text-on-scrim",
  danger: "text-danger",
};

/** The circle's fill per variant — `glass` draws its own surface instead. */
export const ICON_BUTTON_CIRCLE: Record<
  Exclude<IconButtonVariant, "glass">,
  { base: string; hover?: string }
> = {
  plain: { base: "", hover: "web:hover:bg-hover" },
  tonal: { base: "bg-shade" },
  primary: { base: "bg-primary", hover: "web:hover:bg-primary-hover" },
  scrim: { base: "bg-scrim-pill" },
};

/** `disabled` dims and blocks presses; `accessibilityDisabled` dims but stays pressable. */
export const ICON_BUTTON_DISABLED_CLASS = "opacity-50";
export const ICON_BUTTON_A11Y_DISABLED_CLASS = "opacity-40";

const VARIANT_GLYPH: Record<IconButtonVariant, string> = {
  plain: "",
  tonal: "text-ink",
  primary: "text-on-primary",
  glass: "text-ink",
  scrim: "text-on-scrim",
};

export function iconButtonGlyphClass(
  variant: IconButtonVariant,
  tone: IconButtonTone,
  selected?: boolean,
): string {
  if (variant === "plain") {
    // A selected muted glyph inks so the fill variant reads as pressed-in; every other tone
    // and every filled variant already owns its glyph color.
    return selected === true && tone === "muted" ? ICON_BUTTON_TONE.ink : ICON_BUTTON_TONE[tone];
  }
  return VARIANT_GLYPH[variant];
}
