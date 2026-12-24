import { PreviewCard } from "@base-ui/react/preview-card";
import type { ReactNode } from "react";

import { useCn } from "../provider/ui-hooks";
import type { HoverCardProps } from "./hover-card.types";
import { ScopedThemePortal } from "./scoped-theme-portal.web";
import { TextAncestorContext } from "./text-ancestor";

export function HoverCard({
  trigger,
  content,
  openDelay = 500,
  closeDelay = 150,
  triggerClassName,
  testID,
  accessibilityLabel,
}: HoverCardProps): ReactNode {
  const cn = useCn();
  return (
    <PreviewCard.Root>
      {/* Non-interactive wrapper: hover/focus events bubble up from the inner
          Link/Pressable, which keeps its own semantics and needs no ref
          forwarding. */}
      <PreviewCard.Trigger
        render={<span className={cn("inline-flex", triggerClassName)} />}
        delay={openDelay}
        closeDelay={closeDelay}
      >
        {trigger}
      </PreviewCard.Trigger>
      <PreviewCard.Portal>
        <ScopedThemePortal>
          {/* Context crosses portals: reset Text nesting so overlay content keeps the default size. */}
          <TextAncestorContext value={false}>
            <PreviewCard.Positioner
              className="z-popover outline-none"
              side="bottom"
              align="start"
              collisionPadding={8}
            >
              <PreviewCard.Popup
                // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the spec calls for a generic `group`; a fieldset cannot be a Base UI popup
                role="group"
                aria-label={accessibilityLabel}
                className={cn(
                  "bg-surface-raised shadow-popover z-popover w-hover-card rounded-xl p-4 outline-none",
                  "popup-motion",
                )}
                data-testid={testID}
              >
                {content}
              </PreviewCard.Popup>
            </PreviewCard.Positioner>
          </TextAncestorContext>
        </ScopedThemePortal>
      </PreviewCard.Portal>
    </PreviewCard.Root>
  );
}
