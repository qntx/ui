import type { EmojiData } from "./data.types";
import { createEmojiResolver, emojiLookup } from "./resolve";
import type { ResolveShard } from "./resolve";
import { SHARD_LOADERS } from "./shard-loaders.gen";

const shards = new Map<number, ResolveShard>();
const pending = new Map<number, Promise<void>>();
const listeners = new Set<() => void>();
const resolver = createEmojiResolver((index) => shards.get(index));

/** The glyph's Fluent resolution, or undefined while the shard holding its key still loads. */
export const emojiResolution: EmojiData["emojiResolution"] = (glyph) => resolver.resolve(glyph);

/**
 * Loads the glyph's shard once — concurrent calls for the same shard share one import. A rejection
 * clears the pending entry so the next call retries, and rethrows. System glyphs and already loaded
 * shards resolve immediately.
 */
export const loadEmojiResolution: EmojiData["loadEmojiResolution"] = async (glyph) => {
  const lookup = emojiLookup(glyph);
  if (lookup.type === "system" || shards.has(lookup.shard)) {
    return;
  }
  const index = lookup.shard;
  const loader = SHARD_LOADERS[index];
  if (loader === undefined) {
    return;
  }
  let load = pending.get(index);
  if (load === undefined) {
    load = (async () => {
      try {
        const shard = await loader();
        shards.set(index, shard);
        pending.delete(index);
        for (const listener of listeners) {
          listener();
        }
      } catch (error) {
        pending.delete(index);
        throw error;
      }
    })();
    pending.set(index, load);
  }
  return load;
};

export const subscribeEmojiResolutions: EmojiData["subscribeEmojiResolutions"] = (listener) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** The bundled still's content-addressed asset key; unbundled art has no bundled asset. */
export const bundledEmoji: EmojiData["bundledEmoji"] = (art) =>
  art.still.bundled ? art.still.sha256 : undefined;
