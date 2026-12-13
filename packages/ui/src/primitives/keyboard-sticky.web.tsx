import type { ReactElement } from "react";

import { useCn } from "../provider/ui-hooks";
import type { KeyboardStickyProps } from "./keyboard-sticky.types";
import { View } from "./view";

/** The browser resizes the visual viewport itself — a plain view, offsets ignored. */
export function KeyboardSticky({
  children,
  safeAreaBottom = false,
  className,
  testID,
}: KeyboardStickyProps): ReactElement {
  const cn = useCn();
  return (
    <View
      className={cn(className, safeAreaBottom && "pb-[env(safe-area-inset-bottom)]")}
      testID={testID}
    >
      {children}
    </View>
  );
}
