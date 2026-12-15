import type { ReactNode } from "react";

import type { MenuItem } from "./menu.types";
import type { PressFeedback } from "./pressable.types";

export type ContextMenuProps = {
  /** The content the menu anchors to — it also takes taps. */
  children: ReactNode;
  items: ReadonlyArray<MenuItem>;
  /** Content above the items, e.g. a reaction strip; the menu keeps its own item list below it. */
  header?: ReactNode | undefined;
  /** Tap on the content; the menu itself opens on long-press (right-click on web). */
  onPress?: (() => void) | undefined;
  /** Toggle state reported on the tappable content (e.g. the selected tile under the menu). */
  checked?: boolean | undefined;
  /** How the tappable content answers a press. */
  feedback: PressFeedback;
  /** Accessible name for the tappable content — the sheet title on Android. */
  accessibilityLabel: string;
  testID?: string | undefined;
  className?: string | undefined;
};
