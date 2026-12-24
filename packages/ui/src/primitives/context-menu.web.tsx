import { ContextMenu as BaseContextMenu } from "@base-ui/react/context-menu";
import { use, useState } from "react";
import type { ReactElement } from "react";

import { useBreakpoint } from "../hooks/use-breakpoint";
import { useCn } from "../provider/ui-hooks";
import { ActionSheetSlot } from "./action-sheet-slot";
import { ColumnBoundaryContext } from "./column-boundary";
import type { ContextMenuProps } from "./context-menu.types";
import { MenuItems } from "./menu-items.web";
import { MENU_POPUP_CLASS } from "./menu-styles";
import { OverlayPortalContext } from "./overlay-portal";
import { Pressable } from "./pressable";
import { ScopedThemePortal } from "./scoped-theme-portal.web";
import { TextAncestorContext } from "./text-ancestor";

/**
 * Right-click or long-press pops the menu at the pointer (Base UI's ContextMenu), taps keep going
 * to the inner Pressable. Small screens fall back to the bottom sheet like {@link MenuButton}
 * does.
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
  const cn = useCn();
  const breakpoint = useBreakpoint();
  const contextBoundary = use(ColumnBoundaryContext);
  const boundary = contextBoundary instanceof Element ? contextBoundary : undefined;
  const portal = use(OverlayPortalContext);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetMounted, setSheetMounted] = useState(false);

  if (breakpoint === "base") {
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
            setSheetMounted(true);
            setSheetOpen(true);
          }}
        >
          {children}
        </Pressable>
        {sheetMounted ? (
          <ActionSheetSlot
            open={sheetOpen}
            onOpenChange={setSheetOpen}
            title={accessibilityLabel}
            items={items}
            header={header}
          />
        ) : undefined}
      </>
    );
  }

  return (
    <BaseContextMenu.Root>
      {/* The testID names the tappable content — the same contract the other platforms keep;
          menu items live in the portal, so nothing queries them through the trigger. */}
      <BaseContextMenu.Trigger className={className}>
        <Pressable
          feedback={feedback}
          className="block w-full text-start"
          accessibilityLabel={accessibilityLabel}
          checked={checked}
          testID={testID}
          onPress={onPress}
        >
          {children}
        </Pressable>
      </BaseContextMenu.Trigger>
      <BaseContextMenu.Portal container={portal}>
        <ScopedThemePortal>
          {/* Context crosses portals: reset Text nesting so overlay content keeps the default size. */}
          <TextAncestorContext value={false}>
            <BaseContextMenu.Positioner
              className="z-popover outline-none"
              collisionBoundary={boundary}
              collisionPadding={8}
            >
              <BaseContextMenu.Popup className={cn(MENU_POPUP_CLASS, "popup-motion outline-none")}>
                {header}
                <MenuItems items={items} />
              </BaseContextMenu.Popup>
            </BaseContextMenu.Positioner>
          </TextAncestorContext>
        </ScopedThemePortal>
      </BaseContextMenu.Portal>
    </BaseContextMenu.Root>
  );
}
