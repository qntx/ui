import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import type { EmojiArt } from "./resolution";
import { glyphOf } from "./sequence";
import { SHARDS } from "./shards-native.gen";

const fresh = async () => {
  vi.resetModules();
  return import("./data.web");
};

type Loader = ReturnType<typeof vi.fn>;

/** Data.web over the real shards, with every loader wrapped in a counting spy. */
const freshWithSpies = async () => {
  vi.resetModules();
  vi.doMock("./shard-loaders.gen", async () => {
    const actual = await vi.importActual<{
      SHARD_LOADERS: ReadonlyArray<() => Promise<unknown>>;
    }>("./shard-loaders.gen");
    return { SHARD_LOADERS: actual.SHARD_LOADERS.map((loader) => vi.fn(loader)) };
  });
  const mod = await import("./data.web");
  const loadersModule = await import("./shard-loaders.gen");
  const loaders = loadersModule.SHARD_LOADERS as unknown as Loader[];
  return { mod, loaders };
};

// Two keys of one shard, as glyphs — adjacent keys never straddle a shard boundary.
const SHARD_INDEX = 5;
const shardKeys = SHARDS[SHARD_INDEX]!.SEQUENCES.split(" ");
const GLYPH_A = glyphOf(shardKeys[0]!);
const GLYPH_B = glyphOf(shardKeys[1]!);

afterEach(() => {
  vi.doUnmock("./shard-loaders.gen");
});

describe("emoji data (web loader)", () => {
  it("resolves a system glyph synchronously without loading any shard", async () => {
    const mod = await fresh();
    const flag = mod.emojiResolution("🇨🇦");
    expect(flag?.type).toBe("system");
    expect(mod.emojiResolution("😀")).toBeUndefined();
  });

  it("is undefined for a key glyph before its shard loads and defined after", async () => {
    const mod = await fresh();
    expect(mod.emojiResolution("😀")).toBeUndefined();
    await mod.loadEmojiResolution("😀");
    const resolution = mod.emojiResolution("😀");
    expect(resolution?.type).toBe("animated");
    expect(mod.bundledEmoji(resolution as EmojiArt)).toBe((resolution as EmojiArt).still.sha256);
    expect(mod.bundledEmoji(resolution as EmojiArt)).toMatch(/^[0-9a-f]{64}$/u);
  });

  it("bundledEmoji returns no key for unbundled art", async () => {
    const mod = await fresh();
    const unbundled: EmojiArt = {
      type: "static",
      key: "1f600-1f3fb",
      still: { sha256: "a".repeat(64), bytes: 1, bundled: false },
    };
    expect(mod.bundledEmoji(unbundled)).toBeUndefined();
  });

  it("coalesces concurrent loads of two glyphs in the same shard into one import", async () => {
    const { mod, loaders } = await freshWithSpies();
    expect(mod.emojiResolution(GLYPH_A)).toBeUndefined();
    expect(mod.emojiResolution(GLYPH_B)).toBeUndefined();
    await Promise.all([mod.loadEmojiResolution(GLYPH_A), mod.loadEmojiResolution(GLYPH_B)]);
    expect(loaders[SHARD_INDEX]).toHaveBeenCalledTimes(1);
    expect(loaders.reduce((sum, loader) => sum + loader.mock.calls.length, 0)).toBe(1);
    expect(mod.emojiResolution(GLYPH_A)?.type).not.toBe("system");
    expect(mod.emojiResolution(GLYPH_B)?.type).not.toBe("system");
  });

  it("retries after a rejected shard import instead of latching the failure", async () => {
    const { mod, loaders } = await freshWithSpies();
    loaders[SHARD_INDEX]?.mockRejectedValueOnce(new Error("network down"));
    await expect(mod.loadEmojiResolution(GLYPH_A)).rejects.toThrow("network down");
    expect(mod.emojiResolution(GLYPH_A)).toBeUndefined();
    await mod.loadEmojiResolution(GLYPH_A);
    expect(mod.emojiResolution(GLYPH_A)).toBeDefined();
    expect(loaders[SHARD_INDEX]).toHaveBeenCalledTimes(2);
  });

  it("notifies subscribers when a shard lands, and stops after unsubscribe", async () => {
    const mod = await fresh();
    const listener = vi.fn();
    const unsubscribe = mod.subscribeEmojiResolutions(listener);
    await mod.loadEmojiResolution("😀");
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    await mod.loadEmojiResolution("🔥");
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("returns the same object for repeated resolutions of one glyph", async () => {
    const mod = await fresh();
    await mod.loadEmojiResolution("😀");
    expect(mod.emojiResolution("😀")).toBe(mod.emojiResolution("😀"));
    expect(mod.emojiResolution("🇨🇦")).toBe(mod.emojiResolution("🇨🇦"));
  });
});
