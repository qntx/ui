import type { ReactNode } from "react";

export type DialogSize = "sm" | "lg";

export type DialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Runs once the dialog has fully closed (after its dismissal or exit animation). */
  onClosed?: (() => void) | undefined;
  /** Required: visually hide it with `titleHidden`, it still labels the dialog. */
  title: string;
  titleHidden?: boolean | undefined;
  description?: string | undefined;
  /** `sm` is the 320px confirm style, `lg` the 600px composer style. */
  size?: DialogSize | undefined;
  /** When false, Esc and the backdrop do not close the dialog. */
  dismissible?: boolean | undefined;
  /**
   * Web: whether the open dialog takes a browser-history entry so Back closes it; default true.
   * Leave prompts pass false so Back cannot slip past them.
   */
  historyEntry?: boolean | undefined;
  children?: ReactNode;
};
