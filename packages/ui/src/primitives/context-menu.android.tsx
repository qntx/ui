import { useState } from "react";
import type { ReactElement } from "react";

import { haptics } from "../platform/haptics";
import { ActionSheet } from "./action-sheet";
import type { ContextMenuProps } from "./context-menu.types";
import { Pressable } from "./pressable";

/**
 * The long-press context menu on Android: the bottom ActionSheet; iOS uses the system context menu
 * instead, and the web build pops a menu at the pointer on right-click or long-press.
 */
export function ContextMenu({
  children,
  items,
  header,
  onPress,
  checked,
  feedback,
  accessibilityLabel,
  testID,
  className,
}: ContextMenuProps): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        feedback={feedback}
        className={className}
        accessibilityLabel={accessibilityLabel}
        testID={testID}
        checked={checked}
        onPress={onPress}
        onLongPress={() => {
          haptics.longPress();
          setOpen(true);
        }}
      >
        {children}
      </Pressable>
      <ActionSheet
        open={open}
        onOpenChange={setOpen}
        title={accessibilityLabel}
        items={items}
        header={header}
      />
    </>
  );
}
