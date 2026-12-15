import type { ReactElement } from "react";

import { Icon } from "../primitives/icon";
import type { IconSource } from "../primitives/icon.types";
import { Pressable } from "../primitives/pressable";
import { Text } from "../primitives/text";
import { useCn } from "../provider/ui-hooks";

export type NoticeRowProps = {
  /** Names the hidden or collapsed content — the row's leading phrase. */
  label: string;
  /** The action phrase after the middle dot — the row's whole surface presses it. */
  actionLabel: string;
  onPress: () => void;
  icon?: IconSource | undefined;
  /** Surface classes, e.g. the caller's radius token. */
  className?: string | undefined;
  testID?: string | undefined;
};

/**
 * A one-line collapsed-content row — `label · actionLabel` on a bordered surface the whole row
 * presses. The action keeps ink weight so it reads as the affordance while the label stays muted;
 * long labels wrap and never truncate the action.
 */
export function NoticeRow({
  label,
  actionLabel,
  onPress,
  icon,
  className,
  testID,
}: NoticeRowProps): ReactElement {
  const cn = useCn();
  return (
    <Pressable
      feedback="row"
      className={cn("border-line flex-row items-center gap-2 border px-3 py-2", className)}
      role="button"
      accessibilityLabel={`${label}, ${actionLabel}`}
      testID={testID}
      onPress={onPress}
    >
      {icon === undefined ? undefined : <Icon name={icon} size="inline" className="text-muted" />}
      <Text className="text-muted text-body flex-1">
        {label}
        {" · "}
        <Text className="text-ink font-medium">{actionLabel}</Text>
      </Text>
    </Pressable>
  );
}
