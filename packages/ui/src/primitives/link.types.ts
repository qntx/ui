import type { ReactNode } from "react";

import type { AppHref, HttpUrl } from "../media/source";
import type { PressFeedback } from "./pressable.types";

export type LinkProps = {
  /** How the link answers a press (design-system 动效 › 按压). */
  feedback: PressFeedback;
  href: AppHref | HttpUrl;
  /**
   * Intercepts plain presses instead of navigating (the anchor still exposes its href and
   * modifier-clicks keep working). Used by the shell for re-press-to-scroll-top.
   */
  onPress?: (() => void) | undefined;
  /** Marks the link as the current page (aria-current="page" on web). */
  current?: boolean | undefined;
  /** Native only: fires as the press lands, ahead of navigation — the settings row's tap haptic. */
  onPressIn?: (() => void) | undefined;
  replace?: boolean | undefined;
  target?: string | undefined;
  className?: string | undefined;
  children?: ReactNode;
  accessibilityLabel?: string | undefined;
  /**
   * Native custom accessibility actions (VoiceOver/TalkBack "actions" rotor). The card's surface
   * stays out of the accessibility tree on iOS, so its context-menu items live on this link — the
   * screen reader's path into the note.
   */
  accessibilityActions?: ReadonlyArray<{ name: string; label: string }> | undefined;
  onAccessibilityAction?: ((name: string) => void) | undefined;
  testID?: string | undefined;
};
