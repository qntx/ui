import type { ReactElement, ReactNode } from "react";

import {
  ScrollDefaultsContext,
  ScrollInsetContext,
  ScrollRegistrationContext,
} from "./scroll-context";

export function ScrollReset({ children }: { children: ReactNode }): ReactElement {
  return (
    <ScrollDefaultsContext value={undefined}>
      <ScrollRegistrationContext value={undefined}>
        <ScrollInsetContext value={0}>{children}</ScrollInsetContext>
      </ScrollRegistrationContext>
    </ScrollDefaultsContext>
  );
}
