import type { ComponentType } from "react";

export type SpinnerSize = "sm" | "md" | "lg";

export type SpinnerProps = {
  size?: SpinnerSize | undefined;
  /** Token color class for the stroke, e.g. `text-on-primary` on a filled button. */
  colorClassName?: string | undefined;
  /** Defaults to the provider's `loading` string. */
  accessibilityLabel?: string | undefined;
  className?: string | undefined;
  testID?: string | undefined;
};

/** The props a product spinner glyph receives: size and label are always resolved. */
export type SpinnerGlyphProps = Omit<SpinnerProps, "size" | "accessibilityLabel"> & {
  size: SpinnerSize;
  accessibilityLabel: string;
};

/**
 * A product's spinner, passed through `UiProvider`: the whole progress element — its role, label,
 * box and motion — so a product reproduces its own loader exactly.
 */
export type SpinnerGlyph = ComponentType<SpinnerGlyphProps>;
