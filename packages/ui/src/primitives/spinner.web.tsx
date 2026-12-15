import { createElement } from "react";
import type { ReactElement } from "react";

import { useCn, useSpinnerGlyph, useUiStrings } from "../provider/ui-hooks";
import type { SpinnerGlyphProps, SpinnerProps, SpinnerSize } from "./spinner.types";

const SIZE_CLASSES: Record<SpinnerSize, string> = {
  sm: "size-4",
  md: "size-6",
  lg: "size-8",
};

/** The neutral arc: a quarter of a ring turning once every 0.8s over its 20% track. */
function ArcSpinner({
  size,
  accessibilityLabel,
  colorClassName,
  className,
  testID,
}: SpinnerGlyphProps): ReactElement {
  const cn = useCn();
  return (
    <svg
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- SVG needs an explicit progressbar role; <progress> cannot be a shared primitive
      role="progressbar"
      aria-label={accessibilityLabel}
      aria-busy="true"
      className={cn("qntx-spinner", colorClassName ?? "text-muted", SIZE_CLASSES[size], className)}
      viewBox="0 0 24 24"
      fill="none"
      data-testid={testID}
    >
      <circle cx={12} cy={12} r={9} stroke="currentColor" strokeWidth={2.5} strokeOpacity={0.2} />
      <path d="M12 3a9 9 0 0 1 9 9" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round">
        <animateTransform
          attributeName="transform"
          type="rotate"
          from="0 12 12"
          to="360 12 12"
          dur="0.8s"
          repeatCount="indefinite"
        />
      </path>
    </svg>
  );
}

export function Spinner({ size = "md", accessibilityLabel, ...rest }: SpinnerProps): ReactElement {
  const strings = useUiStrings();
  const Glyph = useSpinnerGlyph() ?? ArcSpinner;
  return createElement(Glyph, {
    size,
    accessibilityLabel: accessibilityLabel ?? strings.loading,
    ...rest,
  });
}
