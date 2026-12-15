import type { IconSource } from "./icon.types";

export type MenuItem = {
  key: string;
  label: string;
  /** Secondary muted line under the label — the ActionSheet and the web panel both show it. */
  subtitle?: string | undefined;
  icon?: IconSource | undefined;
  destructive?: boolean | undefined;
  disabled?: boolean | undefined;
  /** Marks a single-choice option; renders a trailing check and checked state. */
  selected?: boolean | undefined;
  testID?: string | undefined;
  /**
   * The web panel swaps the list to this row's children behind a Back row (no fly-out); the
   * ActionSheet flattens them under the parent's heading.
   */
  submenu?: ReadonlyArray<MenuItem> | undefined;
  /**
   * A section change draws a divider in the ActionSheet; the web panel ignores it (its card-menu
   * look draws no separators).
   */
  section?: string | undefined;
  /** Absent for submenu parents — they only swap the list to their children. */
  onSelect?: (() => void) | undefined;
};

export type MenuSize = "md" | "lg";
