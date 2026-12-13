import type { ReactNode } from "react";

import type { MenuAlign, MenuSide } from "./menu-placement";
import type { MenuItem, MenuSize } from "./menu.types";
import type { PressableRole } from "./pressable.types";

export type MenuButtonProps = {
  /** Content rendered inside the menu's own trigger button. */
  trigger: ReactNode;
  /** Accessible name for the trigger button — doubles as the ActionSheet's spoken title. */
  accessibilityLabel: string;
  triggerClassName?: string | undefined;
  /** TestID on the trigger button. */
  testID?: string | undefined;
  /** The trigger's ARIA role — e.g. `tab` for a dropdown tab. Defaults to a button. */
  role?: PressableRole | undefined;
  /** The trigger's selected state (ARIA `selected`) — meaningful alongside `role`. */
  selected?: boolean | undefined;
  items: ReadonlyArray<MenuItem>;
  /**
   * Row density of the web panel: `md` is the 52px note/share style (18.75px icons, 15/20 text),
   * `lg` the 56px nav "More" style (26px icons, 20/24 text). Web panel only — the ActionSheet keeps
   * its own rows.
   */
  size?: MenuSize | undefined;
  /** Web panel only: placement relative to the trigger; `bottom`/`center` by default. */
  side?: MenuSide | undefined;
  /** Web panel only: panel alignment along the side. */
  align?: MenuAlign | undefined;
  /**
   * Web panel only: `fixed` when the trigger sits in fixed or always-stuck chrome, so the panel
   * shares its coordinate space; `absolute` by default.
   */
  positionMethod?: "absolute" | "fixed" | undefined;
  /** Web panel only: gap between the trigger and the panel in pixels. */
  sideOffset?: number | undefined;
  /** Web panel only: slide the panel over the trigger so its top edge covers it. */
  coverTrigger?: boolean | undefined;
};
