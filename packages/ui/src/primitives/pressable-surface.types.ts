import type { ReactNode } from "react";

import type { AppHref } from "../media/source";
import type { MenuRect } from "./menu-placement";

export type PressableSurfaceProps = {
  /**
   * Internal route href; a plain press pushes it onto the navigation stack. Absent for the
   * destination itself (the detail's focus card): the surface still carries the long-press menu but
   * taps stay inert.
   */
  href?: AppHref | undefined;
  /**
   * The surface's context menu — a 350ms hold on native and on web touch (bounds = the measured
   * card frame for the lifted copy), right-click or the keyboard menu key (Shift+F10 / ContextMenu)
   * on desktop web.
   */
  onLongPress?:
    | ((point: {
        x: number;
        y: number;
        bounds?: MenuRect | undefined;
        keyboard?: boolean | undefined;
      }) => void)
    | undefined;
  /**
   * Native custom accessibility actions mirroring the menu's items — VoiceOver's actions rotor and
   * TalkBack's actions menu. Web has no equivalent; keyboard users open the same menu with
   * Shift+F10.
   */
  accessibilityActions?: ReadonlyArray<{ name: string; label: string }> | undefined;
  onAccessibilityAction?: ((name: string) => void) | undefined;
  className?: string | undefined;
  testID?: string | undefined;
  children?: ReactNode;
};
