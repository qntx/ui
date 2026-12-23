import { EMOJI_CATALOG, PICKER_MAX_EMOJI_VERSION } from "./catalog-core";
import type { EmojiEntry } from "./catalog-core";
import { normalizeQuery } from "./normalize";

type Prepared = {
  readonly entry: EmojiEntry;
  readonly labels: Readonly<Record<string, string>>;
  readonly keywords: Readonly<Record<string, ReadonlyArray<string>>>;
};

let prepared: ReadonlyArray<Prepared> | undefined;

function normalizeRecord(values: Readonly<Record<string, string>>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(values).map(([locale, value]) => [locale, normalizeQuery(value)]),
  );
}

function normalizeKeywords(
  values: Readonly<Record<string, ReadonlyArray<string>>>,
): Record<string, ReadonlyArray<string>> {
  return Object.fromEntries(
    Object.entries(values).map(([locale, keywords]) => [
      locale,
      keywords.map((keyword) => normalizeQuery(keyword)),
    ]),
  );
}

function index(): ReadonlyArray<Prepared> {
  prepared ??= EMOJI_CATALOG.filter((entry) => entry.version <= PICKER_MAX_EMOJI_VERSION).map(
    (entry) => ({
      entry,
      labels: normalizeRecord(entry.labels),
      keywords: normalizeKeywords(entry.keywords),
    }),
  );
  return prepared;
}

function labelsFor(item: Prepared, locales: ReadonlyArray<string>): ReadonlyArray<string> {
  return locales.map((locale) => item.labels[locale] ?? item.labels["en"] ?? "");
}

function keywordsFor(item: Prepared, locales: ReadonlyArray<string>): ReadonlyArray<string> {
  return locales.flatMap((locale) => item.keywords[locale] ?? item.keywords["en"] ?? []);
}

function score(item: Prepared, query: string, locales: ReadonlyArray<string>): number | undefined {
  const labels = labelsFor(item, locales);
  const keywords = keywordsFor(item, locales);
  if (labels.some((label) => label === query)) {
    return 0;
  }
  if (labels.some((label) => label.startsWith(query))) {
    return 1;
  }
  if (keywords.some((keyword) => keyword === query)) {
    return 2;
  }
  if (keywords.some((keyword) => keyword.startsWith(query))) {
    return 3;
  }
  if (labels.some((label) => label.includes(query))) {
    return 4;
  }
  if (keywords.some((keyword) => keyword.includes(query))) {
    return 5;
  }
  return undefined;
}

/**
 * Ranked Unicode emoji search over the requested locales. A locale without a label falls back to
 * English. Results never include entries newer than the picker version cap.
 */
export function searchUnicodeEmoji(
  query: string,
  {
    limit = 120,
    locales = ["en", "zh-Hans"],
  }: { limit?: number; locales?: ReadonlyArray<string> } = {},
): ReadonlyArray<EmojiEntry> {
  const normalized = normalizeQuery(query);
  if (normalized === "") {
    return [];
  }
  const items = index();
  const supportedLocales = new Set(Object.keys(items[0]?.labels ?? {}));
  const effectiveLocales = locales.map((locale) => (supportedLocales.has(locale) ? locale : "en"));
  const ranked: Array<{ entry: EmojiEntry; rank: number }> = [];
  for (const item of items) {
    const rank = score(item, normalized, effectiveLocales);
    if (rank !== undefined) {
      ranked.push({ entry: item.entry, rank });
    }
  }
  ranked.sort((a, b) => a.rank - b.rank || (a.entry.order ?? 0) - (b.entry.order ?? 0));
  return ranked.slice(0, limit).map((row) => row.entry);
}
