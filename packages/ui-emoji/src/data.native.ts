import { BUNDLED_EMOJI } from "./bundled-native.gen";
import type { EmojiData } from "./data.types";
import { createEmojiResolver } from "./resolve";
import { SHARDS } from "./shards-native.gen";

const resolver = createEmojiResolver((index) => SHARDS[index]);

/** The glyph's Fluent resolution — native bundles every shard statically, so it is always defined. */
export const emojiResolution: EmojiData["emojiResolution"] = (glyph) => resolver.resolve(glyph);

// oxlint-disable-next-line typescript/promise-function-async -- the loader contract returns a promise; every shard is already loaded
export const loadEmojiResolution: EmojiData["loadEmojiResolution"] = (_glyph) => Promise.resolve();

export const subscribeEmojiResolutions: EmojiData["subscribeEmojiResolutions"] = () => {
  return () => undefined;
};

export const bundledEmoji: EmojiData["bundledEmoji"] = (art) => BUNDLED_EMOJI[art.key];
