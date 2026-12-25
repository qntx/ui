import type { ReactElement } from "react";

import type { ActionSheetHeadingProps } from "./action-sheet-heading.types";
import { Text } from "./text";
import { View } from "./view";

/**
 * A flattened submenu's label row. Native screen readers have no menu-children rule to conflict
 * with, and the heading role lets users jump between the flattened sections.
 */
export function ActionSheetHeading({ label, testID }: ActionSheetHeadingProps): ReactElement {
  return (
    <View role="heading" testID={testID} className="pt-2 pb-1">
      <Text className="text-muted text-xs font-bold">{label}</Text>
    </View>
  );
}
