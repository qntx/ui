import { useState } from "react";
import type { ReactNode } from "react";

import { ScrollRegistrationContext } from "./scroll-context";
import { createScrollToTopController, ScrollToTopContext } from "./scroll-to-top";
import type { ScrollToTopController } from "./scroll-to-top";

export function ScrollToTopScope({
  controller,
  children,
}: {
  controller?: ScrollToTopController | undefined;
  children?: ReactNode;
}): ReactNode {
  // The useState initializer runs once per scope; an explicit controller prop wins over it.
  const [own] = useState(createScrollToTopController);
  const active = controller ?? own;
  return (
    <ScrollToTopContext value={active}>
      <ScrollRegistrationContext value={(jump) => active.register(jump)}>
        {children}
      </ScrollRegistrationContext>
    </ScrollToTopContext>
  );
}
