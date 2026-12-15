import type { ReactElement } from "react";

import { formatFullTime, formatRelativeTime } from "../format/format";
import { useNow } from "../hooks/use-now";
import { Text } from "../primitives/text";
import { Tooltip } from "../primitives/tooltip";
import { useCn, useUiLocale, useUiStrings } from "../provider/ui-hooks";

export type RelativeTimeProps = {
  /** Unix timestamp in seconds. */
  createdAt: number;
  className?: string | undefined;
  testID?: string | undefined;
  numberOfLines?: number | undefined;
};

export function RelativeTime({
  createdAt,
  className,
  testID,
  numberOfLines,
}: RelativeTimeProps): ReactElement {
  const cn = useCn();
  const locale = useUiLocale();
  const strings = useUiStrings();
  const now = useNow();
  const full = formatFullTime(createdAt, locale);
  const text = (
    <Text
      className={cn("text-muted", className)}
      accessibilityLabel={full}
      testID={testID}
      numberOfLines={numberOfLines}
    >
      {formatRelativeTime(createdAt, now, locale, strings.now)}
    </Text>
  );
  return <Tooltip label={full}>{text}</Tooltip>;
}
