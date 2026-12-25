import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip";
import type { ReactNode } from "react";

import { useCn } from "../provider/ui-hooks";
import { ScopedThemePortal } from "./scoped-theme-portal.web";
import { TextAncestorContext } from "./text-ancestor";
import type { TooltipProps } from "./tooltip.types";

export function Tooltip({ label, children, testID }: TooltipProps): ReactNode {
  const cn = useCn();
  return (
    <BaseTooltip.Provider>
      <BaseTooltip.Root>
        {/* Non-interactive wrapper: focus/hover events bubble up from the
            inner element, so children need no ref forwarding. */}
        <BaseTooltip.Trigger render={<span className="inline-flex" />}>
          {children}
        </BaseTooltip.Trigger>
        <BaseTooltip.Portal>
          <ScopedThemePortal>
            {/* Context crosses portals: reset Text nesting so overlay content keeps the default size. */}
            <TextAncestorContext value={false}>
              <BaseTooltip.Positioner className="z-popover outline-none">
                <BaseTooltip.Popup
                  data-testid={testID}
                  className={cn(
                    "bg-toast text-on-toast z-popover rounded-xl px-2 py-1 text-xs",
                    "popup-motion",
                  )}
                >
                  {label}
                </BaseTooltip.Popup>
              </BaseTooltip.Positioner>
            </TextAncestorContext>
          </ScopedThemePortal>
        </BaseTooltip.Portal>
      </BaseTooltip.Root>
    </BaseTooltip.Provider>
  );
}
