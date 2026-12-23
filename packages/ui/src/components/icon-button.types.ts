import type { Ref } from "react";

import type { iconButton } from "../generated/tokens.gen";
import type { ViewInstance } from "../host.types";
import type { IconSource } from "../primitives/icon.types";

export type IconButtonVariant = "plain" | "tonal" | "primary" | "glass" | "scrim";
export type IconButtonSize = keyof typeof iconButton.sizes;
/** Glyph tone for the `plain` variant — the filled variants own their glyph color. */
export type IconButtonTone = "ink" | "muted" | "on-scrim" | "danger";

type IconButtonLook = {
  icon: IconSource;
  variant?: IconButtonVariant | undefined;
  size?: IconButtonSize | undefined;
  /** Only `plain` reads it. */
  tone?: IconButtonTone | undefined;
  /** The glyph switches to its fill variant and inks. */
  selected?: boolean | undefined;
  /** Mirrors directional icons (back, share) under RTL layouts. */
  mirrorInRtl?: boolean | undefined;
  /** Drawn-glass fallback: pass `false` over an already-blurred surface. */
  blur?: boolean | undefined;
  /** Outer positioning and margins only — the circle's size and look are the variant's. */
  className?: string | undefined;
  testID?: string | undefined;
};

export type IconButtonFaceProps = IconButtonLook;

export type IconButtonProps = IconButtonLook & {
  accessibilityLabel: string;
  onPress: () => void;
  disabled?: boolean | undefined;
  /** Stays pressable, reads as disabled and draws dimmed (composer tool with a reason). */
  accessibilityDisabled?: boolean | undefined;
  accessibilityHint?: string | undefined;
  /** Marks a control that expands a popup (menu, disclosure) with its open state. */
  expanded?: boolean | undefined;
  /** Toggle state for pressables that switch something (composer tools, the scrim bookmark). */
  checked?: boolean | undefined;
  /** The host node — native only, e.g. for `sendAccessibilityEvent`. */
  ref?: Ref<ViewInstance> | undefined;
};
