import type { ReactNode } from "react";

export type KeyboardStickyProps = {
  children?: ReactNode;
  /**
   * Vertical offsets in pt, negative upward: `closed` while the keyboard is hidden (e.g. lifting
   * the view above a floating tab bar), `opened` while it is shown (the gap above the keyboard).
   */
  offset?: { closed: number; opened: number } | undefined;
  /**
   * Pads the content by the bottom safe-area inset while the keyboard is hidden; as the keyboard
   * opens the inset slides under it, so the content rides directly on the keyboard.
   */
  safeAreaBottom?: boolean | undefined;
  className?: string | undefined;
  testID?: string | undefined;
};
