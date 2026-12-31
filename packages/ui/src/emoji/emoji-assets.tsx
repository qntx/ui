import type { ReactElement, ReactNode } from "react";

import { EmojiAssetsContext } from "./use-emoji-assets";
import type { EmojiAssets } from "./use-emoji-assets";

export type { EmojiAssets } from "./use-emoji-assets";

export type EmojiAssetsProviderProps = {
  readonly value: EmojiAssets | undefined;
  readonly children: ReactNode;
};

/** Provides emoji asset URL resolvers to `@qntx/ui/emoji` components in this subtree. */
export function EmojiAssetsProvider({ value, children }: EmojiAssetsProviderProps): ReactElement {
  return <EmojiAssetsContext value={value}>{children}</EmojiAssetsContext>;
}
