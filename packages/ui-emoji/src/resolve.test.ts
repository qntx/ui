import { describe, expect, it } from "vite-plus/test";

import manifestData from "../data/manifest.json" with { type: "json" };
import type { EmojiArt, EmojiResolution } from "./resolution";
import { createEmojiResolver, emojiLookup } from "./resolve";
import { glyphOf } from "./sequence";
import { SHARD_STARTS } from "./shard-starts.gen";
import { SHARDS } from "./shards-native.gen";

type ManifestRow = {
  readonly s160: { readonly sha256: string; readonly bytes: number };
  readonly b160?: { readonly sha256: string; readonly bytes: number };
  readonly a160?: {
    readonly sha256: string;
    readonly bytes: number;
    readonly durationMs: number;
  };
};

const manifestEmoji = manifestData.emoji as unknown as Readonly<Record<string, ManifestRow>>;
const manifestRows = Object.entries(manifestEmoji).map(([key, row]) => ({
  key,
  row,
  type: row.a160 === undefined ? ("static" as const) : ("animated" as const),
}));

const resolver = createEmojiResolver((index) => SHARDS[index]);
const resolve = (input: string) => {
  const resolution = resolver.resolve(input);
  if (resolution === undefined) {
    throw new Error(`unresolved with every shard loaded: ${input}`);
  }
  return resolution;
};

describe("resolution through the shards", () => {
  it("returns the hash and no origin", () => {
    const row = manifestEmoji["1f600"]!;
    const resolution = resolve("😀");
    expect(resolution.type).toBe("animated");
    const animated = resolution as Extract<EmojiResolution, { type: "animated" }>;
    expect(animated.still).toStrictEqual({
      sha256: row.s160.sha256,
      bytes: row.s160.bytes,
      bundled: true,
    });
    expect(animated.animated).toStrictEqual({
      sha256: row.a160!.sha256,
      bytes: row.a160!.bytes,
      durationMs: row.a160!.durationMs,
    });
    expect("url" in animated.still).toBe(false);
    expect("url" in animated.animated).toBe(false);
    expect(JSON.stringify(animated)).not.toMatch(/https?:|assets\.meowl|\/emoji\//u);
  });

  it("goes to system for flags, FE0E and unknown text without throwing", () => {
    expect(() => resolve("abc")).not.toThrow();
    expect(resolve("🇨🇦").type).toBe("system");
    expect(resolve("❤︎").type).toBe("system");
    expect(resolve("abc").type).toBe("system");
  });

  it("goes to system for an unsupported sequence without throwing", () => {
    expect(() => resolve("👨‍")).not.toThrow();
    expect(resolve("👨‍").type).toBe("system");
  });

  it("resolves 😀 to the manifest's animated art", () => {
    const row = manifestEmoji["1f600"]!;
    const resolution = resolve("😀");
    expect(resolution.type).toBe("animated");
    const animated = resolution as Extract<EmojiResolution, { type: "animated" }>;
    expect(animated.still.sha256).toBe(row.s160.sha256);
    expect(animated.still.bytes).toBe(row.s160.bytes);
    expect(animated.still.bundled).toBe(true);
    expect(animated.animated.sha256).toBe(row.a160!.sha256);
    expect(animated.animated.bytes).toBe(row.a160!.bytes);
    expect(animated.animated.durationMs).toBe(row.a160!.durationMs);
  });

  it("resolves a skin-tone key without a bundled still", () => {
    const resolution = resolve("👍🏽");
    expect(resolution.type).not.toBe("system");
    expect((resolution as EmojiArt).still.bundled).toBe(false);
  });

  it("round-trips every manifest key through the packed tables", () => {
    for (const { key, row, type } of manifestRows) {
      const resolution = resolve(glyphOf(key));
      expect(resolution.type).toBe(type);
      const art = resolution as {
        key?: string;
        still?: { sha256: string; bytes: number; bundled: boolean };
        animated?: { sha256: string; bytes: number; durationMs: number };
      };
      expect(art.key).toBe(key);
      expect(art.still?.sha256).toBe(row.s160.sha256);
      expect(art.still?.bytes).toBe(row.s160.bytes);
      expect(art.still?.bundled).toBe(row.b160 !== undefined);
      expect(art.animated?.sha256).toBe(row.a160?.sha256);
      expect(art.animated?.bytes).toBe(row.a160?.bytes);
      expect(art.animated?.durationMs).toBe(row.a160?.durationMs);
    }
  });

  it("places every key in exactly one shard and emojiLookup finds that shard", () => {
    const owners = new Map<string, number>();
    for (const [index, shard] of SHARDS.entries()) {
      for (const key of shard.SEQUENCES.split(" ")) {
        expect(owners.has(key)).toBe(false);
        owners.set(key, index);
      }
    }
    expect([...owners.keys()].toSorted()).toStrictEqual(Object.keys(manifestEmoji).toSorted());
    for (const [key, index] of owners) {
      const lookup = emojiLookup(glyphOf(key));
      expect(lookup).toStrictEqual({ type: "key", key, shard: index });
    }
  });

  it("keeps shard starts strictly ascending", () => {
    const starts = SHARD_STARTS.split(" ");
    expect(starts).toHaveLength(SHARDS.length);
    expect(starts).toStrictEqual([...starts].toSorted());
    expect(new Set(starts).size).toBe(starts.length);
    for (const [index, shard] of SHARDS.entries()) {
      expect(shard.SEQUENCES.split(" ")[0]).toBe(starts[index]);
    }
  });
});
