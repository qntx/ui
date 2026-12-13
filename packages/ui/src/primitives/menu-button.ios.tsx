import { Host, Menu as SwiftMenu, RNHostView } from "@expo/ui/swift-ui";
import {
  accessibilityIdentifier,
  accessibilityLabel as accessibilityLabelModifier,
} from "@expo/ui/swift-ui/modifiers";
import { isValidElement } from "react";
import type { ReactElement, ReactNode } from "react";

import type { MenuButtonProps } from "./menu-button.types";
import { swiftMenuItems } from "./menu-swift-items.ios";

/** RNHostView hosts one element; non-element triggers (strings) get a fragment box. */
function triggerElement(trigger: ReactNode): ReactElement {
  if (isValidElement(trigger)) {
    return trigger;
  }
  // eslint-disable-next-line react/jsx-no-useless-fragment -- the box is type-driven, not markup
  return <>{trigger}</>;
}

/**
 * Tapping the trigger opens the system pull-down menu anchored on the trigger; the trigger itself
 * is hosted RN content. Single tap opens the menu (no primary action), so the press response is the
 * system's own.
 */
export function MenuButton({
  trigger,
  accessibilityLabel,
  testID,
  items,
}: MenuButtonProps): ReactElement {
  return (
    <Host matchContents>
      <SwiftMenu
        label={<RNHostView matchContents>{triggerElement(trigger)}</RNHostView>}
        modifiers={[
          accessibilityLabelModifier(accessibilityLabel),
          ...(testID === undefined ? [] : [accessibilityIdentifier(testID)]),
        ]}
      >
        {swiftMenuItems(items)}
      </SwiftMenu>
    </Host>
  );
}
