import { typography } from "@qntx/ui-tokens";

// WCAG 200% text resize.
const WEB_TEXT_SCALE = 2;

export const LARGEST_TEXT_SCALE_VARS = Object.fromEntries(
  Object.entries(typography).flatMap(([name, entry]) => [
    [`--text-${name}`, `${entry.size * WEB_TEXT_SCALE}px`],
    [`--text-${name}--line-height`, `${entry.lineHeight * WEB_TEXT_SCALE}px`],
  ]),
);
