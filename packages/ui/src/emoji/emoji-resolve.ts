import type { EmojiResolution } from "@qntx/ui-emoji";

import type { EmojiAssets } from "./emoji-assets";
import { safeEmojiUrl } from "./emoji-url";

export type ResolvedEmojiVisual =
  | { readonly kind: "image"; readonly src: string; readonly animated: boolean }
  | { readonly kind: "bundled"; readonly assetId: number; readonly animated: false }
  | { readonly kind: "glyph"; readonly glyph: string };

/**
 * Selects the concrete visual source for a Unicode emoji from its catalog resolution, optional
 * caller asset resolvers, playback slot state, and optional native bundled Metro asset id.
 */
export function resolveEmojiVisual(
  glyph: string,
  resolution: EmojiResolution | undefined,
  assets: EmojiAssets | undefined,
  playing: boolean,
  bundled: number | string | undefined,
): ResolvedEmojiVisual {
  if (resolution === undefined || resolution.type === "system") {
    return { kind: "glyph", glyph };
  }
  if (resolution.type === "animated" && playing && assets !== undefined) {
    const animatedUrl = safeEmojiUrl(assets.animated(resolution.animated.sha256));
    if (animatedUrl !== undefined) {
      return { kind: "image", src: animatedUrl, animated: true };
    }
  }
  if (typeof bundled === "number") {
    return { kind: "bundled", assetId: bundled, animated: false };
  }
  if (assets !== undefined) {
    const stillUrl = safeEmojiUrl(assets.still(resolution.still.sha256, resolution.still.bundled));
    if (stillUrl !== undefined) {
      return { kind: "image", src: stillUrl, animated: false };
    }
  }
  return { kind: "glyph", glyph };
}
