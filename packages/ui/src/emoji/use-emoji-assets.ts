import { createContext, use } from "react";

/** Caller-supplied content-addressed emoji asset URLs (no hard-coded origin in `@qntx/ui`). */
export type EmojiAssets = {
  /** URL for a 160 px still WebP, or `undefined` to fall back to the bundled asset or glyph. */
  readonly still: (sha256: string, bundled: boolean) => string | undefined;
  /** URL for a 160 px animated WebP, or `undefined` to stay on the still frame. */
  readonly animated: (sha256: string) => string | undefined;
};

export const EmojiAssetsContext = createContext<EmojiAssets | undefined>(undefined);

/** Reads the nearest `EmojiAssets` configuration, or `undefined` when none is supplied. */
export function useEmojiAssets(): EmojiAssets | undefined {
  return use(EmojiAssetsContext);
}
