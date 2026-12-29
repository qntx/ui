import { createContext, use } from "react";

import type { TopBarList } from "./top-bar.types";

export const TopBarScrollContext = createContext<TopBarList | undefined>(undefined);

/** The nearest TopBar's animated state and content inset for chrome that must ride or clear it. */
export function useTopBar(): TopBarList | undefined {
  return use(TopBarScrollContext);
}
