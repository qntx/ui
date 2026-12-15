import type { ReactElement } from "react";

import { Text } from "../primitives/text";
import { useCn } from "../provider/ui-hooks";
import { visibleGroups } from "./address-text-model";
import type { AddressTextProps } from "./address-text.types";

export type { AddressTextProps } from "./address-text.types";

/** Grouped addresses: groups alternate ink intensity and never break internally. */
export function AddressText({ groups, short = false, testID }: AddressTextProps): ReactElement {
  const cn = useCn();
  const visible = visibleGroups(groups, short);
  return (
    <Text
      className="text-ink text-body font-mono"
      dir="ltr"
      accessibilityLabel={groups.join("")}
      testID={testID}
      numberOfLines={short ? 1 : undefined}
      adjustsFontSizeToFit={short ? true : undefined}
      minimumFontScale={short ? 0.5 : undefined}
      ellipsizeMode={short ? "clip" : undefined}
    >
      {visible.map(({ group, index }, position) => (
        <Text
          key={`${index}-${group}`}
          className={cn("inline-block", index % 2 === 0 ? "text-ink" : "text-ink-secondary")}
        >
          {group}
          {position === visible.length - 1 ? "" : "\u2009"}
        </Text>
      ))}
    </Text>
  );
}
