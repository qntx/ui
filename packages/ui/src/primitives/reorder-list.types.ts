import type { ReactNode } from "react";

export type ReorderListProps<T> = {
  items: ReadonlyArray<T>;
  keyOf: (item: T) => string;
  /** Fixed row height in points — the drag maths relies on it. */
  rowHeight: number;
  /** The row content after the leading handle. */
  renderItem: (item: T, index: number) => ReactNode;
  /** The handle's accessible name, e.g. "Reorder nos.lol". */
  handleLabel: (item: T) => string;
  onMove: (from: number, to: number) => void;
  testID?: string | undefined;
};
