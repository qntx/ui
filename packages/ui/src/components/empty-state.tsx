import type { ReactElement } from "react";

import { Icon } from "../primitives/icon";
import type { IconSource } from "../primitives/icon.types";
import { Text } from "../primitives/text";
import { View } from "../primitives/view";
import { Button } from "./button";

export type EmptyStateProps = {
  title: string;
  description?: string | undefined;
  action?: { label: string; onPress: () => void } | undefined;
  icon?: IconSource | undefined;
  testID?: string | undefined;
};

export function EmptyState({
  title,
  description,
  action,
  icon,
  testID,
}: EmptyStateProps): ReactElement {
  const handleAction = action?.onPress;
  return (
    <View className="items-center gap-4 px-8 py-12" testID={testID}>
      {icon === undefined ? undefined : <Icon name={icon} size="hero" className="text-muted" />}
      <Text className="text-ink text-center text-2xl font-extrabold">{title}</Text>
      {description === undefined ? undefined : (
        <Text className="text-muted text-body text-center">{description}</Text>
      )}
      {action === undefined ? undefined : (
        <Button label={action.label} size="lg" onPress={handleAction} />
      )}
    </View>
  );
}
