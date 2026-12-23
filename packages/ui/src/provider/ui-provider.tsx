import type { ReactElement, ReactNode } from "react";

import type { ClassRegistry } from "@qntx/ui-tokens/build";

import { cn, createCn } from "../cn";
import { classes as coreClasses } from "../generated/tokens.gen";
import type { SpinnerGlyph } from "../primitives/spinner.types";
import { defaultStrings } from "./strings";
import type { UiStrings } from "./strings";
import { UiContext } from "./ui-context";
import type { UiContextValue } from "./ui-context";

/** The one product configuration `@qntx/ui` reads. Every field is optional. */
export type UiConfig = {
  /** Translations of the default texts; missing keys keep their English default. */
  readonly strings?: Partial<UiStrings> | undefined;
  /** BCP 47 locale for dates, lists and counts. Default `en`. */
  readonly locale?: string | undefined;
  /** The product extension's class registry (`emitModule` writes it), so `useCn` merges its names. */
  readonly classes?: ClassRegistry | undefined;
  /** Draws every `Spinner`, `Button`'s loading state included. Default: the neutral arc. */
  readonly spinner?: SpinnerGlyph | undefined;
};

export type UiProviderProps = UiConfig & { readonly children: ReactNode };

/** Supplies a product's strings, locale, token classes and spinner glyph to every component below. */
export function UiProvider({
  strings,
  locale = "en",
  classes,
  spinner,
  children,
}: UiProviderProps): ReactElement {
  const value: UiContextValue = {
    strings: { ...defaultStrings, ...strings },
    locale,
    cn: classes === undefined ? cn : createCn(coreClasses, classes),
    spinner,
  };
  return <UiContext value={value}>{children}</UiContext>;
}
