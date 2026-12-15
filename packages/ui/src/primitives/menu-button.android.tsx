import { useState } from "react";
import type { ReactElement } from "react";

import { ActionSheet } from "./action-sheet";
import type { MenuButtonProps } from "./menu-button.types";
import { Pressable } from "./pressable";

/**
 * Tapping the trigger opens the bottom `ActionSheet` on Android; iOS uses the system pull-down menu
 * instead.
 */
export function MenuButton({
  trigger,
  accessibilityLabel,
  triggerClassName,
  testID,
  role,
  selected,
  items,
}: MenuButtonProps): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        feedback="control"
        className={triggerClassName}
        accessibilityLabel={accessibilityLabel}
        role={role}
        selected={selected}
        expanded={open}
        testID={testID}
        onPress={() => {
          setOpen(true);
        }}
      >
        {trigger}
      </Pressable>
      <ActionSheet open={open} onOpenChange={setOpen} title={accessibilityLabel} items={items} />
    </>
  );
}
