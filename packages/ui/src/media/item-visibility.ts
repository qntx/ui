import { createContext, use } from "react";

export type ItemVisibility = {
  /** List position; used as the autoplay rank so the topmost visible item wins. */
  index: number;
  visible: boolean;
};

/**
 * Per-item visibility supplied by the native `List` (Legend List viewability). Components rendered
 * outside a list get the default — always visible at rank 0.
 */
export const ItemVisibilityContext = createContext<ItemVisibility>({ index: 0, visible: true });

/**
 * The enclosing list row's visibility — `visible` is `true` outside any list (the context default),
 * so profile pages, hover cards and detail screens behave as on-screen rows.
 */
export function useItemVisible(): ItemVisibility {
  return use(ItemVisibilityContext);
}
