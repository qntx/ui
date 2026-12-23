import type { ReactElement } from "react";

import { View } from "../primitives/view";
import { useCn } from "../provider/ui-hooks";

export type UnreadDotProps = {
  /** What the marker announces to screen readers — e.g. "Unread". */
  accessibilityLabel?: string | undefined;
  className?: string | undefined;
  testID?: string | undefined;
};

/**
 * The 8pt primary dot marking unread content — the notifications tab badge and the unread marker on
 * notification rows. Boolean only: it never carries a count.
 */
export function UnreadDot({ accessibilityLabel, className, testID }: UnreadDotProps): ReactElement {
  const cn = useCn();
  return (
    <View
      className={cn("bg-primary size-2 rounded-full", className)}
      role={accessibilityLabel === undefined ? undefined : "img"}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
    />
  );
}
