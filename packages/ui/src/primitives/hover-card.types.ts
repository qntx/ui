import type { ReactNode } from "react";

export type HoverCardProps = {
  /**
   * The element the card anchors to. On web it stays the focusable element; no extra interactive
   * wrapper is added. On native it is rendered as-is.
   */
  trigger: ReactNode;
  content: ReactNode;
  /** The web popup's `role="group"` accessible name — e.g. `"Ada Owl profile preview"`. */
  accessibilityLabel?: string | undefined;
  /** Hover delay in milliseconds before the card opens. */
  openDelay?: number | undefined;
  /** Delay in milliseconds before the card closes after the pointer leaves. */
  closeDelay?: number | undefined;
  /**
   * Extra classes on the web trigger wrapper — e.g. `min-w-0 shrink` when the trigger sits in a
   * truncating flex row.
   */
  triggerClassName?: string | undefined;
  /** Test id on the pop-up element itself (the positioned card, not its content). */
  testID?: string | undefined;
};
