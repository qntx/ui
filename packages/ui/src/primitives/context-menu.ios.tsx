import { ContextMenu as SwiftContextMenu, Host, RNHostView } from "@expo/ui/swift-ui";
import type { ReactElement } from "react";

import { useCn } from "../provider/ui-hooks";
import type { ContextMenuProps } from "./context-menu.types";
import { swiftMenuItems } from "./menu-swift-items.ios";
import { Pressable } from "./pressable";

/**
 * The long-press context menu on iOS: the system context menu — the trigger lifts into its preview
 * with the system's own haptic and animation; VoiceOver reaches the items as actions. Taps and the
 * press feedback stay on the RN pressable hosted inside the trigger.
 *
 * The host fills the width its RN parent gives and matches only its content's height;
 * `boundedByHost` measures the hosted content inside that width in yoga itself, so flexible-width
 * content truncates and lays out exactly as it does unhosted — including in the re-rendered lifted
 * preview.
 */
export function ContextMenu({
  children,
  items,
  onPress,
  checked,
  feedback,
  accessibilityLabel,
  testID,
  className,
}: ContextMenuProps): ReactElement {
  const cn = useCn();
  return (
    <Host matchContents={{ vertical: true }} style={{ width: "100%" }}>
      <SwiftContextMenu>
        <SwiftContextMenu.Trigger>
          <RNHostView matchContents={{ vertical: true }} boundedByHost>
            <Pressable
              feedback={feedback}
              className={cn("w-full", className)}
              accessibilityLabel={accessibilityLabel}
              testID={testID}
              checked={checked}
              onPress={onPress}
            >
              {children}
            </Pressable>
          </RNHostView>
        </SwiftContextMenu.Trigger>
        <SwiftContextMenu.Items>{swiftMenuItems(items)}</SwiftContextMenu.Items>
      </SwiftContextMenu>
    </Host>
  );
}
