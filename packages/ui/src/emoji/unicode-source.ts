import { normalizeSequence } from "@qntx/ui-emoji";
import {
  baseEmojiKey,
  emojiCategories,
  emojiEntry,
  emojiLabel,
  normalizeQuery,
  searchUnicodeEmoji,
  tonedEmoji,
} from "@qntx/ui-emoji/catalog";
import type { EmojiEntry } from "@qntx/ui-emoji/catalog";

import { DEFAULT_MAX_RECENT, MAX_RECENT_CAP, sanitizePickerItems } from "./emoji-picker-model";
import type {
  EmojiPickerItem,
  EmojiPickerSection,
  EmojiPickerSource,
  UnicodeEmojiSourceOptions,
} from "./emoji-picker.types";

const HEX_KEY_RE = /^[0-9a-f]+(?:-[0-9a-f]+)*$/i;

function resolveRecentBaseKey(rawKey: string): string {
  const trimmed = rawKey.trim();
  const normalized = HEX_KEY_RE.test(trimmed) ? trimmed.toLowerCase() : normalizeSequence(trimmed);
  return baseEmojiKey(normalized);
}

function entryToItem(
  entry: EmojiEntry,
  locale: string,
  skinTone: UnicodeEmojiSourceOptions["skinTone"],
): EmojiPickerItem {
  const { key, glyph } = tonedEmoji(entry, skinTone);
  return {
    kind: "glyph",
    key,
    glyph,
    label: emojiLabel(entry, locale),
  };
}

/**
 * Builds a product-free Unicode `EmojiPickerSource` backed by `@qntx/ui-emoji/catalog`, applying
 * the caller's localized strings, bounded recents, skin tone, and optional custom search items.
 */
export function createUnicodeEmojiSource({
  locale,
  skinTone,
  recent = [],
  maxRecent = DEFAULT_MAX_RECENT,
  strings,
  customItems = [],
  key = "unicode",
  label,
  searchLimit = 120,
}: UnicodeEmojiSourceOptions): EmojiPickerSource {
  const normalizedMax = Number.isNaN(maxRecent) ? DEFAULT_MAX_RECENT : maxRecent;
  const boundedMax = Math.max(0, Math.min(MAX_RECENT_CAP, Math.floor(normalizedMax)));
  const safeSearchLimit = Number.isFinite(searchLimit) ? Math.max(1, Math.floor(searchLimit)) : 120;
  const searchLocales = locale === "en" ? ["en"] : [locale, "en"];
  const recentSeen = new Set<string>();
  const recentItems: EmojiPickerItem[] = [];
  for (const rawKey of recent) {
    if (recentItems.length >= boundedMax) {
      break;
    }
    const baseKey = resolveRecentBaseKey(rawKey);
    if (recentSeen.has(baseKey)) {
      continue;
    }
    const entry = emojiEntry(baseKey);
    if (entry === undefined) {
      continue;
    }
    recentSeen.add(baseKey);
    recentItems.push(entryToItem(entry, locale, skinTone));
  }

  const sections: EmojiPickerSection[] = [];
  if (recentItems.length > 0) {
    sections.push({
      key: "recent",
      title: strings.recent,
      items: recentItems,
    });
  }

  for (const category of emojiCategories()) {
    const title = strings.categories[category.key];
    const items = category.entries.map((entry) => entryToItem(entry, locale, skinTone));
    if (items.length === 0) {
      continue;
    }
    const [first] = items;
    sections.push({
      key: category.key,
      title,
      ...(first?.kind === "glyph" ? { icon: { glyph: first.glyph } } : {}),
      items,
    });
  }

  const safeCustom = sanitizePickerItems(customItems);

  return {
    key,
    label: label ?? strings.categories.smileys,
    sections,
    skinTones: true,
    search(query) {
      const normalized = normalizeQuery(query);
      if (normalized === "") {
        return [];
      }
      const unicodeHits = searchUnicodeEmoji(query, {
        limit: safeSearchLimit,
        locales: searchLocales,
      }).map((entry) => entryToItem(entry, locale, skinTone));
      const customHits = safeCustom.filter(
        (item) =>
          normalizeQuery(item.label).includes(normalized) ||
          normalizeQuery(item.key).includes(normalized),
      );
      return sanitizePickerItems([...unicodeHits, ...customHits]);
    },
  };
}
