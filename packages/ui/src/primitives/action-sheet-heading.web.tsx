import type { ReactElement } from "react";

import type { ActionSheetHeadingProps } from "./action-sheet-heading.types";
import { Text } from "./text";
import { View } from "./view";

/**
 * A flattened submenu's label row. Aria menus may contain only menu items, groups and
 * separators, so on web the row carries no role — it labels visually, like Base UI's group
 * labels, and stays invisible to the menu's required-children computation.
 */
export function ActionSheetHeading({ label, testID }: ActionSheetHeadingProps): ReactElement {
  return (
    <View testID={testID} className="pt-2 pb-1">
      <Text className="text-muted text-xs font-bold">{label}</Text>
    </View>
  );
}
