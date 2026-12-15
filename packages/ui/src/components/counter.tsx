import type { ReactElement } from "react";

import { formatCount } from "../format/format";
import { Text } from "../primitives/text";
import { useCn, useUiLocale } from "../provider/ui-hooks";

export type CounterProps = {
  value: number;
  className?: string | undefined;
  testID?: string | undefined;
};

export function Counter({ value, className, testID }: CounterProps): ReactElement {
  const cn = useCn();
  const locale = useUiLocale();
  return (
    <Text
      className={cn("text-muted text-xs tabular-nums", className)}
      ellipsizeMode="clip"
      numberOfLines={1}
      testID={testID}
    >
      {formatCount(value, locale)}
    </Text>
  );
}
