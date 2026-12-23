import type { EmojiArt, EmojiResolution } from "./resolution";

/**
 * The emoji data module both platforms implement. Web loads the resolve shards on demand, so a
 * resolution is undefined until its shard arrives; native bundles every shard and always resolves.
 */
export type EmojiData = {
  /** The glyph's Fluent resolution, or undefined while the shard holding its key still loads. */
  readonly emojiResolution: (glyph: string) => EmojiResolution | undefined;
  /** Loads the glyph's shard (once per shard); resolves immediately where nothing needs loading. */
  readonly loadEmojiResolution: (glyph: string) => Promise<void>;
  /** Notifies after a shard loads; returns the unsubscribe function. */
  readonly subscribeEmojiResolutions: (listener: () => void) => () => void;
  /** A bundled still's key on web, the Metro asset id on native. */
  readonly bundledEmoji: (art: EmojiArt) => number | string | undefined;
};
