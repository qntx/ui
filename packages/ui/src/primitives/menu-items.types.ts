import type { MenuItem, MenuSize } from "./menu.types";

export type MenuItemsProps = {
  items: ReadonlyArray<MenuItem>;
  /** Row density of the web panel, `"md"` by default; the ActionSheet keeps its own rows. */
  size?: MenuSize | undefined;
};
