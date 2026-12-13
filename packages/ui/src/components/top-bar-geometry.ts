import { sizes } from "@qntx/ui-tokens";

import { useTopInset } from "../hooks/use-top-inset";

/** Air between the top bar's bottom edge and the content's first edge. */
export const TOP_BAR_GAP = 8;

export type TopBarGeometry = {
  /** Top of the bar row — the safe-area top, like UINavigationBar. */
  readonly rowTop: number;
  /** The row's bottom edge: rowTop + sizes.nativeHeader. */
  readonly rowBottom: number;
  /** Where scrolling content starts at rest: rowBottom + TOP_BAR_GAP. */
  readonly contentTop: number;
};

/** The geometry every `TopBarScreen` shares. */
export function useTopBarGeometry(): TopBarGeometry {
  const rowTop = useTopInset();
  const rowBottom = rowTop + sizes.nativeHeader;
  return { rowTop, rowBottom, contentTop: rowBottom + TOP_BAR_GAP };
}
