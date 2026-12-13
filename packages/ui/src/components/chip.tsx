import type { ReactElement } from "react";

import { Icon } from "../primitives/icon";
import type { IconSource } from "../primitives/icon.types";
import { Pressable } from "../primitives/pressable";
import { Text } from "../primitives/text";
import { View } from "../primitives/view";
import { useCn } from "../provider/ui-hooks";

export type ChipProps = {
  label: string;
  selected?: boolean | undefined;
  onPress?: (() => void) | undefined;
  icon?: IconSource | undefined;
  testID?: string | undefined;
};

export function Chip({ label, selected, onPress, icon, testID }: ChipProps): ReactElement {
  const cn = useCn();
  const selectedClasses = selected === true ? "bg-primary border-primary" : "border-line-strong";
  const textClass = selected === true ? "text-on-primary" : "text-ink";
  const body = (
    <>
      {icon === undefined ? undefined : <Icon name={icon} size="inline" className={textClass} />}
      <Text className={cn("text-body font-medium", textClass)} numberOfLines={1}>
        {label}
      </Text>
    </>
  );
  const chipClass = cn(
    "h-8 shrink-0 flex-row items-center gap-1.5 rounded-full border px-3",
    selectedClasses,
    onPress !== undefined && "web:hover:bg-hover",
  );
  if (onPress !== undefined) {
    return (
      <Pressable
        feedback="control"
        className={chipClass}
        checked={selected}
        accessibilityLabel={label}
        testID={testID}
        onPress={onPress}
      >
        {body}
      </Pressable>
    );
  }
  return (
    <View className={chipClass} testID={testID}>
      {body}
    </View>
  );
}
