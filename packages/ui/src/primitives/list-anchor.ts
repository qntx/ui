import type { ListAnchor } from "./list.types";

/** A rendered row's key and viewport-relative geometry. */
export type AnchorRow = {
  readonly key: string;
  readonly top: number;
  readonly bottom: number;
};

/**
 * The first row whose bottom edge sits below the viewport top — the row a remount re-aligns to
 * restore the scroll position. Rows fully scrolled past are skipped, so the anchor is usually cut
 * off at the top and its `offset` is negative.
 */
export function pickAnchor(rows: Iterable<AnchorRow | undefined>): ListAnchor | undefined {
  for (const row of rows) {
    if (row !== undefined && row.bottom > 0) {
      return { key: row.key, offset: row.top };
    }
  }
  return undefined;
}
