import type { EmojiResolution } from "./resolution";
import { codePointsOf, normalizeSequence } from "./sequence";
import { SHARD_STARTS } from "./shard-starts.gen";

export { normalizeSequence, skinToneOf, withSkinTone } from "./sequence";
export type { SkinTone } from "./sequence";
export type { EmojiArt, EmojiAsset, EmojiResolution, EmojiStill } from "./resolution";

/** One generated shard of the resolve table: the packed strings for a contiguous key range. */
export type ResolveShard = {
  readonly SEQUENCES: string;
  readonly FLAGS: string;
  readonly STILLS: string;
  readonly STILL_BYTES: string;
  readonly ANIMATIONS: string;
  readonly ANIMATION_BYTES: string;
  readonly DURATIONS: string;
};

/**
 * Where a glyph's art would live: the system glyph when no Fluent art can exist (FE0E, flags, tag
 * sequences), else its normalized key and the index of the shard holding that key.
 */
export type EmojiLookup =
  | { readonly type: "system"; readonly glyph: string }
  | { readonly type: "key"; readonly key: string; readonly shard: number };

const FE0E = String.fromCodePoint(0xfe0e);
const HASH_CHARS = 43;
const STARTS = SHARD_STARTS.split(" ");

function isFlag(parts: ReadonlyArray<number>): boolean {
  return parts.every((cp) => cp >= 0x1f1e6 && cp <= 0x1f1ff);
}

function isTagSequence(parts: ReadonlyArray<number>): boolean {
  return parts.some((cp) => cp >= 0xe0020 && cp <= 0xe007f);
}

function base64UrlValue(code: number): number {
  if (code >= 97 && code <= 122) {
    return code - 71;
  }
  if (code >= 65 && code <= 90) {
    return code - 65;
  }
  if (code >= 48 && code <= 57) {
    return code + 4;
  }
  return code === 45 ? 62 : 63;
}

/** Decode one unpadded base64url 32-byte hash to lowercase hex. */
function hexOfBase64Url(encoded: string): string {
  let buffer = 0;
  let bits = 0;
  let hex = "";
  for (let i = 0; i < encoded.length; i += 1) {
    buffer = buffer * 64 + base64UrlValue(encoded.codePointAt(i) ?? 0);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      const divisor = 2 ** bits;
      hex += Math.floor(buffer / divisor)
        .toString(16)
        .padStart(2, "0");
      buffer %= divisor;
    }
  }
  return hex;
}

function hashAt(packed: string, index: number): string {
  return hexOfBase64Url(packed.slice(index * HASH_CHARS, (index + 1) * HASH_CHARS));
}

type ResolveTables = {
  readonly indexes: ReadonlyMap<string, number>;
  readonly animationRanks: Int32Array;
  readonly stillBytes: ReadonlyArray<number>;
  readonly animationBytes: ReadonlyArray<number>;
  readonly durations: ReadonlyArray<number>;
};

const decimalList = (packed: string): number[] =>
  packed
    .split(",")
    .filter((part) => part !== "")
    .map(Number);

// A shard's decoded tables never change — build them once per shard object.
const tablesCache = new WeakMap<ResolveShard, ResolveTables>();

function tablesOf(shard: ResolveShard): ResolveTables {
  let tables = tablesCache.get(shard);
  if (tables === undefined) {
    const keys = shard.SEQUENCES.split(" ");
    const indexes = new Map<string, number>();
    const animationRanks = new Int32Array(keys.length);
    const stillBytes = decimalList(shard.STILL_BYTES);
    const animationBytes = decimalList(shard.ANIMATION_BYTES);
    const durations = decimalList(shard.DURATIONS);
    let rank = 0;
    for (const [index, key] of keys.entries()) {
      indexes.set(key, index);
      if (Number(shard.FLAGS[index]) >= 2) {
        animationRanks[index] = rank;
        rank += 1;
      } else {
        animationRanks[index] = -1;
      }
    }
    tables = { indexes, animationRanks, stillBytes, animationBytes, durations };
    tablesCache.set(shard, tables);
  }
  return tables;
}

/**
 * The largest shard index whose start key sorts at or before `key` — plain JS string comparison,
 * the same order the generator's `toSorted()` emits. A key before every start lands on shard 0,
 * where it simply is not found.
 */
function shardIndexOf(key: string): number {
  let lo = 0;
  let hi = STARTS.length - 1;
  let found = 0;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    if ((STARTS[mid] ?? "") <= key) {
      found = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return found;
}

/**
 * Classify a glyph (or sequence of glyphs): flags, tag sequences, FE0E text presentation and
 * anything else without Fluent art go straight to system; everything else is its normalized key
 * plus the shard that key lives in. Shard membership says nothing about presence — a key can sort
 * into a shard that does not contain it.
 */
export function emojiLookup(input: string): EmojiLookup {
  if (input.includes(FE0E)) {
    return { type: "system", glyph: input.replaceAll(FE0E, "") };
  }
  const parts = codePointsOf(input);
  if (isFlag(parts) || isTagSequence(parts)) {
    return { type: "system", glyph: input };
  }
  const key = normalizeSequence(input);
  return { type: "key", key, shard: shardIndexOf(key) };
}

/** The key's resolution inside its shard: animated → static → system (key absent). */
export function resolveInShard(key: string, input: string, shard: ResolveShard): EmojiResolution {
  const { indexes, animationRanks, stillBytes, animationBytes, durations } = tablesOf(shard);
  const index = indexes.get(key);
  if (index === undefined) {
    return { type: "system", glyph: input };
  }
  const stillSha256 = hashAt(shard.STILLS, index);
  const still = {
    sha256: stillSha256,
    bytes: stillBytes[index] ?? 0,
    bundled: Number(shard.FLAGS[index]) % 2 === 1,
  };
  const rank = animationRanks[index] ?? -1;
  if (rank >= 0) {
    const animatedSha256 = hashAt(shard.ANIMATIONS, rank);
    return {
      type: "animated",
      key,
      still,
      animated: {
        sha256: animatedSha256,
        bytes: animationBytes[rank] ?? 0,
        durationMs: durations[rank] ?? 0,
      },
    };
  }
  return { type: "static", key, still };
}

/**
 * A memoizing resolver over shards that may not be loaded yet: `resolve` returns undefined while
 * the glyph's shard is missing and the same object for the same input once resolved (stable
 * identity for useSyncExternalStore).
 */
export function createEmojiResolver(shardAt: (index: number) => ResolveShard | undefined): {
  resolve: (input: string) => EmojiResolution | undefined;
} {
  const memo = new Map<string, EmojiResolution>();
  return {
    resolve(input: string): EmojiResolution | undefined {
      const hit = memo.get(input);
      if (hit !== undefined) {
        return hit;
      }
      const lookup = emojiLookup(input);
      if (lookup.type === "system") {
        const resolution: EmojiResolution = { type: "system", glyph: lookup.glyph };
        memo.set(input, resolution);
        return resolution;
      }
      const shard = shardAt(lookup.shard);
      if (shard === undefined) {
        return undefined;
      }
      const resolution = resolveInShard(lookup.key, input, shard);
      memo.set(input, resolution);
      return resolution;
    },
  };
}
