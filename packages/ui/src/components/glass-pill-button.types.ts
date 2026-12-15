import type { IconSource } from "../primitives/icon.types";

export type GlassPillButtonProps = {
  label: string;
  /** Leading glyph; a label-only capsule is valid (the header's Edit pill). */
  icon?: IconSource | undefined;
  /** Danger ink for destructive actions (the edit bar's Delete pill). */
  tone?: "danger" | undefined;
  disabled?: boolean | undefined;
  /** Overrides the a11y label when the visible label alone would not say what the pill does. */
  accessibilityLabel?: string | undefined;
  onPress: () => void;
  testID?: string | undefined;
};
