import { use } from "react";

import type { Cn } from "../cn";
import type { SpinnerGlyph } from "../primitives/spinner.types";
import type { UiStrings } from "./strings";
import { UiContext } from "./ui-context";

/** The product's supplied UI strings. Throws when called outside `UiProvider`. */
export function useUiStrings(): UiStrings {
  const { strings } = use(UiContext);
  if (strings === undefined) {
    throw new Error("useUiStrings must be called within a UiProvider");
  }
  return strings;
}

/** The locale formatters use. */
export function useUiLocale(): string {
  return use(UiContext).locale;
}

/** The class merger for class names received from a consumer: core plus product token names. */
export function useCn(): Cn {
  return use(UiContext).cn;
}

/** The product's spinner glyph, if it supplied one. */
export function useSpinnerGlyph(): SpinnerGlyph | undefined {
  return use(UiContext).spinner;
}
