import type { ReactNode } from "react";

export type SheetSnapPoint = "auto" | number;

/**
 * Keep the sheet mounted while it closes — unmounting a presented sheet orphans the native
 * controller on iOS.
 */
export type SheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Runs once the sheet has fully dismissed. */
  onClosed?: (() => void) | undefined;
  /** Required: visually hide it with `titleHidden`, it still labels the sheet. */
  title: string;
  titleHidden?: boolean | undefined;
  /**
   * Fractions of the screen height (0–1) or `auto` for content height. Native maps them to detents;
   * web honors the first numeric entry as a fixed fraction of the viewport height.
   */
  snapPoints?: ReadonlyArray<SheetSnapPoint> | undefined;
  /** When false, swipe, backdrop tap, Escape and hardware back do not close the sheet. */
  dismissible?: boolean | undefined;
  /**
   * Default true. Native maps to TrueSheet `dimmed`; when false on web the sheet renders no
   * backdrop and stays non-modal so the screen behind it keeps animating.
   */
  dimmed?: boolean | undefined;
  /**
   * The sheet body fills the detent and a `List` rendered inside becomes the sheet's scrollable:
   * native hands its ref to TrueSheet so the sheet pins at its detent before the list scrolls; web
   * bounds the same grid inside the dialog's flex column. Never wrap the list in a ScrollView.
   */
  scrollable?: boolean | undefined;
  /** Pinned below the body; native keeps it above the keyboard and the bottom inset. */
  footer?: ReactNode | undefined;
  children?: ReactNode;
};
