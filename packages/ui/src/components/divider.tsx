import type { ReactElement } from "react";

import { View } from "../primitives/view";
import { useCn } from "../provider/ui-hooks";

export type DividerProps = {
  orientation?: "horizontal" | "vertical" | undefined;
  className?: string | undefined;
  testID?: string | undefined;
};

export function Divider({
  orientation = "horizontal",
  className,
  testID,
}: DividerProps): ReactElement {
  const cn = useCn();
  const horizontal = orientation === "horizontal";
  return (
    <View
      aria-hidden
      testID={testID}
      className={cn(
        "bg-line shrink-0 self-stretch",
        horizontal ? "native:h-hairline web:h-px" : "native:w-hairline web:w-px",
        className,
      )}
    />
  );
}
