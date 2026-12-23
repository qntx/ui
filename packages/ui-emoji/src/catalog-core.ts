import emojiData from "../data/emoji.json" with { type: "json" };
import { glyphOf } from "./sequence";
import type { SkinTone } from "./sequence";

/** The locales the generated Unicode catalog carries. */
export type EmojiLocale = "en" | "zh-Hans";

/** One Unicode emoji catalog row, generated into `data/emoji.json` by `tools/gen-emoji.ts`. */
export type EmojiEntry = {
  /**
   * Normalized key: lowercase hex code points, `-` joined, FE0F stripped — equals
   * `normalizeSequence(glyph)`.
   */
  readonly key: string;
  readonly glyph: string;
  readonly group?: number;
  readonly order?: number;
  readonly version: number;
  readonly labels: Readonly<Record<EmojiLocale, string>>;
  readonly keywords: Readonly<Record<EmojiLocale, ReadonlyArray<string>>>;
  /** Tone modifier → the variant's normalized key, e.g. `1f3fd` → `1f44d-1f3fd`. */
  readonly skins?: Readonly<Record<string, string>>;
};

// oxlint-disable-next-line no-unsafe-type-assertion -- data/emoji.json is pipeline-generated.
export const EMOJI_CATALOG = emojiData as unknown as ReadonlyArray<EmojiEntry>;

/**
 * The picker's category list, in display order — emojibase group 2 (components) folds into its
 * parents.
 */
const EMOJI_CATEGORIES = [
  "smileys",
  "people",
  "animals",
  "food",
  "travel",
  "activities",
  "objects",
  "symbols",
  "flags",
] as const;

export type EmojiCategory = (typeof EMOJI_CATEGORIES)[number];

const CATEGORY_GROUP: Readonly<Record<number, EmojiCategory>> = {
  0: "smileys",
  1: "people",
  3: "animals",
  4: "food",
  5: "travel",
  6: "activities",
  7: "objects",
  8: "symbols",
  9: "flags",
};

/**
 * Fluent art and the shipping platform emoji fonts stop at Emoji 15.1 — newer entries would draw
 * missing-glyph boxes, so the picker never offers them. Catalog lookups stay unfiltered: a received
 * reaction still resolves.
 */
export const PICKER_MAX_EMOJI_VERSION = 15.1;

const byKey = new Map(EMOJI_CATALOG.map((entry) => [entry.key, entry]));
const bySkinKey = new Map(
  EMOJI_CATALOG.flatMap((entry) =>
    Object.values(entry.skins ?? {}).map((skin) => [skin, entry.key] as const),
  ),
);

/** The catalog row for a normalized key, or undefined for anything the pipeline does not list. */
export function emojiEntry(key: string): EmojiEntry | undefined {
  return byKey.get(key);
}

let categories:
  | ReadonlyArray<{ key: EmojiCategory; entries: ReadonlyArray<EmojiEntry> }>
  | undefined;

/** The `{ key, entries }` sections sorted by catalog order — built once. */
export function emojiCategories(): ReadonlyArray<{
  key: EmojiCategory;
  entries: ReadonlyArray<EmojiEntry>;
}> {
  if (categories === undefined) {
    const buckets = new Map<EmojiCategory, EmojiEntry[]>();
    for (const entry of EMOJI_CATALOG) {
      if (entry.version > PICKER_MAX_EMOJI_VERSION) {
        continue;
      }
      const category = entry.group === undefined ? undefined : CATEGORY_GROUP[entry.group];
      if (category !== undefined) {
        const list = buckets.get(category) ?? [];
        list.push(entry);
        buckets.set(category, list);
      }
    }
    categories = EMOJI_CATEGORIES.filter((key) => buckets.has(key)).map((key) => {
      const items = buckets.get(key) ?? [];
      return { key, entries: items.toSorted((a, b) => (a.order ?? 0) - (b.order ?? 0)) };
    });
  }
  return categories;
}

/**
 * The catalog key `key` rolls up to — itself for base entries, the owning base key for skin
 * variants, `key` unchanged for anything the pipeline does not list.
 */
export function baseEmojiKey(key: string): string {
  return byKey.has(key) ? key : (bySkinKey.get(key) ?? key);
}

/** The label for `locale`; a locale without a label falls back to English. */
export function emojiLabel(entry: EmojiEntry, locale: string): string {
  return locale === "en" || locale === "zh-Hans" ? entry.labels[locale] : entry.labels.en;
}

/** `entry` at `tone` — the skin variant's `{key, glyph}` when present, the base entry otherwise. */
export function tonedEmoji(
  entry: EmojiEntry,
  tone: SkinTone | undefined,
): { key: string; glyph: string } {
  const key = tone === undefined ? undefined : entry.skins?.[tone];
  return key === undefined ? { key: entry.key, glyph: entry.glyph } : { key, glyph: glyphOf(key) };
}
