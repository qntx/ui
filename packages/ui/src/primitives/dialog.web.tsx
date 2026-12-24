import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { useEffect, useEffectEvent, useRef } from "react";
import type { ReactElement } from "react";

import { TopBarScrollContext } from "../components/top-bar-scroll";
import { useOverlayBackPress } from "../platform/navigation";
import { useCn } from "../provider/ui-hooks";
import type { DialogProps } from "./dialog.types";
import { useOverlayPresence } from "./overlay-presence";
import { ScopedThemePortal } from "./scoped-theme-portal.web";
import { sheetTitleClass } from "./sheet-title-style";
import { SquircleView } from "./squircle-view";
import { TextAncestorContext } from "./text-ancestor";

export function Dialog({
  open,
  onOpenChange,
  onClosed,
  title,
  titleHidden,
  description,
  size = "sm",
  dismissible = true,
  historyEntry = true,
  children,
}: DialogProps): ReactElement {
  const cn = useCn();
  useOverlayPresence(open);
  const wasOpen = useRef(open);
  const closed = useEffectEvent(() => {
    onClosed?.();
  });
  useEffect(() => {
    if (wasOpen.current && !open) {
      closed();
    }
    wasOpen.current = open;
  }, [open]);

  useOverlayBackPress(open && historyEntry, () => {
    onOpenChange(false);
  });

  return (
    <BaseDialog.Root
      open={open}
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
    >
      <BaseDialog.Portal>
        <ScopedThemePortal>
          {/* Context crosses portals: reset Text nesting so overlay content keeps the default size. */}
          <TextAncestorContext value={false}>
            <TopBarScrollContext value={undefined}>
              <BaseDialog.Backdrop
                className={cn("bg-overlay z-modal fixed inset-0", "backdrop-motion")}
              />
              <BaseDialog.Popup
                className={cn(
                  "z-modal fixed inset-s-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 outline-none",
                  "dialog-motion",
                  size === "sm"
                    ? "w-80"
                    : "w-modal top-[5vh] max-w-[calc(100vw-32px)] translate-y-0",
                )}
              >
                <SquircleView
                  className={cn("bg-card flex-1 rounded-xl", size === "sm" ? "p-8" : "p-0")}
                >
                  <BaseDialog.Title
                    className={cn(sheetTitleClass, titleHidden === true && "sr-only")}
                  >
                    {title}
                  </BaseDialog.Title>
                  {description === undefined ? undefined : (
                    <BaseDialog.Description className="text-muted text-body mt-2 text-center">
                      {description}
                    </BaseDialog.Description>
                  )}
                  <div className="mt-6">{children}</div>
                </SquircleView>
              </BaseDialog.Popup>
            </TopBarScrollContext>
          </TextAncestorContext>
        </ScopedThemePortal>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}
