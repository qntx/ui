import { createContext } from "react";

import { cn } from "../cn";
import type { Cn } from "../cn";
import type { SpinnerGlyph } from "../primitives/spinner.types";
import { defaultStrings } from "./strings";
import type { UiStrings } from "./strings";

export type UiContextValue = {
  readonly strings: UiStrings;
  readonly locale: string;
  readonly cn: Cn;
  readonly spinner: SpinnerGlyph | undefined;
};

export const UiContext = createContext<UiContextValue>({
  strings: defaultStrings,
  locale: "en",
  cn,
  spinner: undefined,
});
