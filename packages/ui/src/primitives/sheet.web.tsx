import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { use, useEffect, useEffectEvent, useRef } from "react";
import type { ReactElement } from "react";

import { TopBarScrollContext } from "../components/top-bar-scroll";
import { useNavigation } from "../platform/navigation";
import { useCn } from "../provider/ui-hooks";
import { OverlayPortalContext } from "./overlay-portal";
import { useOverlayPresence } from "./overlay-presence";
import { ScopedThemePortal } from "./scoped-theme-portal.web";
import { sheetTitleClass } from "./sheet-title-style";
import type { SheetProps } from "./sheet.types";
import { SquircleView } from "./squircle-view";
import { TextAncestorContext } from "./text-ancestor";

export function Sheet({
  open,
  onOpenChange,
  onClosed,
  title,
  titleHidden,
  snapPoints,
  dismissible = true,
  dimmed = true,
  footer,
  children,
}: SheetProps): ReactElement | undefined {
  const cn = useCn();
  useOverlayPresence(open);
  const navigation = useNavigation();
  const portal = use(OverlayPortalContext);
  // Mouse opens default initialFocus to the first tabbable child — a floating-label field would
  // open focused (docked label, focus ring). Aim it at the popup itself (it has tabIndex -1), so
  // no sheet steals focus into its first field.
  const popupRef = useRef<HTMLDivElement>(null);
  const onBack = useEffectEvent(() => {
    onOpenChange(false);
  });

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    return navigation.pushOverlay(onBack);
  }, [open, navigation]);

  // Web honors a single numeric snap point as a fixed viewport-height fraction — the comments
  // sheet's 60% — while `auto`-only sheets keep content sizing.
  const detent = snapPoints?.find((point): point is number => typeof point === "number");

  return (
    <BaseDialog.Root
      open={open}
      // An undimmed sheet leaves the page visible behind it, so it must not trap focus or
      // lock the screen the way a modal does.
      modal={dimmed}
      onOpenChange={(next, details) => {
        if (
          !next &&
          !dismissible &&
          (details.reason === "escape-key" || details.reason === "outside-press")
        ) {
          details.cancel();
          return;
        }
        onOpenChange(next);
      }}
      onOpenChangeComplete={(next) => {
        if (!next) {
          onClosed?.();
        }
      }}
    >
      <BaseDialog.Portal container={portal}>
        <ScopedThemePortal>
          {/* Context crosses portals: reset Text nesting so overlay content keeps the default size. */}
          <TextAncestorContext value={false}>
            <TopBarScrollContext value={undefined}>
              {dimmed ? (
                <BaseDialog.Backdrop
                  className={cn("bg-overlay z-modal fixed inset-0", "backdrop-motion")}
                />
              ) : null}
              {/* Below `sm` the sheet docks to the bottom edge at full width; from
            `sm` up it is laid out like the large dialog. */}
              <BaseDialog.Popup
                ref={popupRef}
                initialFocus={popupRef}
                className={cn(
                  "z-modal fixed inset-x-0 bottom-0 flex outline-none",
                  detent === undefined && "max-h-[85vh]",
                  "sm:w-modal sm:inset-x-auto sm:top-[5vh] sm:bottom-auto sm:left-1/2 sm:-translate-x-1/2",
                  "sheet-motion",
                )}
                {...(detent === undefined ? {} : { style: { height: `${detent * 100}dvh` } })}
              >
                <SquircleView className="bg-card rounded-t-sheet min-h-0 flex-1 flex-col sm:rounded-xl">
                  <BaseDialog.Title
                    className={cn(
                      "px-4 pt-4 pb-4",
                      sheetTitleClass,
                      titleHidden === true && "sr-only",
                    )}
                  >
                    {title}
                  </BaseDialog.Title>
                  {/* Flex column like the native content View so children stretch
                to full width (and can bleed past the padding with -mx-4). A hidden title is
                sr-only, so the content needs its own top padding. */}
                  <div
                    className={cn(
                      "flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-4",
                      titleHidden === true && "pt-4",
                    )}
                  >
                    {children}
                  </div>
                  {/* The footer docks to the sheet's bottom edge: 16px sides and an 8px gap above
                the bottom safe-area inset, matching the native sheet. */}
                  {footer === undefined ? null : (
                    <div className="flex shrink-0 flex-col px-4 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
                      {footer}
                    </div>
                  )}
                </SquircleView>
              </BaseDialog.Popup>
            </TopBarScrollContext>
          </TextAncestorContext>
        </ScopedThemePortal>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}
