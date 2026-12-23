import { Menu as BaseMenu } from "@base-ui/react/menu";
import { use, useState } from "react";
import type { ReactElement } from "react";

import { useBreakpoint } from "../hooks/use-breakpoint";
import { useCn } from "../provider/ui-hooks";
import { ActionSheetSlot } from "./action-sheet-slot";
import { ColumnBoundaryContext } from "./column-boundary";
import type { MenuButtonProps } from "./menu-button.types";
import { MenuItems } from "./menu-items.web";
import { MENU_POPUP_CLASS } from "./menu-styles";
import { OverlayPortalContext } from "./overlay-portal";
import { Pressable } from "./pressable";
import { ScopedThemePortal } from "./scoped-theme-portal.web";
import { TextAncestorContext } from "./text-ancestor";

const TRIGGER_CLASS =
  "focus-visible:ring-focus flex cursor-pointer items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-card";

/**
 * ADR-077: at the `base` breakpoint the trigger opens the bottom `ActionSheet` like native; at
 * wider breakpoints it opens the card-menu panel — no separators, in-place submenu pages.
 */
export function MenuButton({
  trigger,
  accessibilityLabel,
  triggerClassName,
  testID,
  role,
  selected,
  items,
  size = "md",
  side = "bottom",
  align = "center",
  positionMethod,
  sideOffset = 0,
  coverTrigger = false,
}: MenuButtonProps): ReactElement {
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
          feedback="control"
          className={cn(TRIGGER_CLASS, triggerClassName)}
          accessibilityLabel={accessibilityLabel}
          role={role}
          selected={selected}
          expanded={sheetOpen}
          testID={testID}
          onPress={() => {
            setSheetMounted(true);
            setSheetOpen(true);
          }}
        >
          {trigger}
        </Pressable>
        {sheetMounted ? (
          <ActionSheetSlot
            open={sheetOpen}
            onOpenChange={setSheetOpen}
            title={accessibilityLabel}
            items={items}
          />
        ) : undefined}
      </>
    );
  }

  return (
    <BaseMenu.Root>
      <BaseMenu.Trigger
        className={cn(TRIGGER_CLASS, triggerClassName)}
        aria-label={accessibilityLabel}
        role={role}
        aria-selected={selected}
        data-testid={testID}
      >
        {trigger}
      </BaseMenu.Trigger>
      <BaseMenu.Portal container={portal}>
        <ScopedThemePortal>
          {/* Context crosses portals: reset Text nesting so overlay content keeps the default size. */}
          <TextAncestorContext value={false}>
            <BaseMenu.Positioner
              className="z-popover outline-none"
              side={side}
              align={align}
              positionMethod={positionMethod}
              sideOffset={coverTrigger ? ({ anchor }) => -anchor.height : sideOffset}
              collisionBoundary={boundary}
              collisionPadding={8}
            >
              <BaseMenu.Popup className={cn(MENU_POPUP_CLASS, "popup-motion outline-none")}>
                <MenuItems items={items} size={size} />
              </BaseMenu.Popup>
            </BaseMenu.Positioner>
          </TextAncestorContext>
        </ScopedThemePortal>
      </BaseMenu.Portal>
    </BaseMenu.Root>
  );
}
