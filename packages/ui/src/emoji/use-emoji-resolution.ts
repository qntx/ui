import { useEffect, useState, useSyncExternalStore } from "react";

import { emojiResolution, loadEmojiResolution, subscribeEmojiResolutions } from "@qntx/ui-emoji";
import type { EmojiResolution } from "@qntx/ui-emoji";

/**
 * Subscribes to the emoji shard store for `glyph`, triggering its lazy shard load when needed.
 * Falls back to `{ type: "system", glyph }` if shard loading fails.
 */
export function useEmojiResolution(glyph: string): EmojiResolution | undefined {
  const [failedGlyph, setFailedGlyph] = useState<string | undefined>(undefined);
  const resolved = useSyncExternalStore(
    subscribeEmojiResolutions,
    () => emojiResolution(glyph),
    () => undefined,
  );

  useEffect(() => {
    if (resolved !== undefined) {
      return undefined;
    }
    let cancelled = false;
    void (async () => {
      try {
        await loadEmojiResolution(glyph);
      } catch {
        if (!cancelled) {
          setFailedGlyph(glyph);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [glyph, resolved]);

  if (resolved !== undefined) {
    return resolved;
  }
  if (failedGlyph === glyph) {
    return { type: "system", glyph };
  }
  return undefined;
}
