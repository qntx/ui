import type { SkinTone } from "@qntx/ui-emoji";

import type { EmojiPickerItem, EmojiPickerSection, EmojiPickerSource } from "./emoji-picker.types";
import { safeEmojiUrl } from "./emoji-url";

export const SKIN_TONE_CHOICES: ReadonlyArray<SkinTone | undefined> = [
  undefined,
  "1f3fb",
  "1f3fc",
  "1f3fd",
  "1f3fe",
  "1f3ff",
];

export const DEFAULT_MAX_RECENT = 32;
export const MAX_RECENT_CAP = 64;

function isPositiveDimension(value: number | undefined): boolean {
  return value === undefined || (Number.isFinite(value) && value > 0);
}

function readString(raw: unknown, field: string): string {
  if (typeof raw !== "object" || raw === null) {
    return "";
  }
  const value: unknown = Reflect.get(raw, field);
  return typeof value === "string" ? value : "";
}

function readNumber(raw: unknown, field: string): number | undefined {
  if (typeof raw !== "object" || raw === null) {
    return undefined;
  }
  const value: unknown = Reflect.get(raw, field);
  return typeof value === "number" ? value : undefined;
}

/** Validates one picker item at the boundary; returns `undefined` for malformed or hostile items. */
export function sanitizePickerItem(raw: unknown): EmojiPickerItem | undefined {
  if (typeof raw !== "object" || raw === null) {
    return undefined;
  }
  const key = readString(raw, "key").trim();
  const label = readString(raw, "label").trim();
  if (key === "" || label === "") {
    return undefined;
  }
  const kind: unknown = Reflect.get(raw, "kind");
  if (kind === "glyph") {
    const glyph = readString(raw, "glyph");
    if (glyph.trim() === "") {
      return undefined;
    }
    return { kind: "glyph", key, glyph, label };
  }
  if (kind === "image") {
    const src = safeEmojiUrl(readString(raw, "src"));
    if (src === undefined) {
      return undefined;
    }
    const rawStill = readString(raw, "stillSrc");
    const stillSrc = rawStill === "" ? undefined : safeEmojiUrl(rawStill);
    const width = readNumber(raw, "width");
    const height = readNumber(raw, "height");
    if (!isPositiveDimension(width) || !isPositiveDimension(height)) {
      return undefined;
    }
    return {
      kind: "image",
      key,
      src,
      label,
      ...(stillSrc === undefined ? {} : { stillSrc }),
      ...(width === undefined ? {} : { width }),
      ...(height === undefined ? {} : { height }),
    };
  }
  return undefined;
}

/** Filters malformed entries and deduplicates items by `key`, keeping the first valid entry. */
export function sanitizePickerItems(items: ReadonlyArray<EmojiPickerItem>): EmojiPickerItem[] {
  const seen = new Set<string>();
  const out: EmojiPickerItem[] = [];
  for (const raw of items) {
    const item = sanitizePickerItem(raw);
    if (item === undefined || seen.has(item.key)) {
      continue;
    }
    seen.add(item.key);
    out.push(item);
  }
  return out;
}

/** Deduplicates sources and sections by `key` and sanitizes every item at the prop boundary. */
export function sanitizePickerSources(
  sources: ReadonlyArray<EmojiPickerSource>,
): EmojiPickerSource[] {
  const seenSources = new Set<string>();
  const out: EmojiPickerSource[] = [];
  for (const source of sources) {
    const key = source.key.trim();
    const label = source.label.trim();
    if (key === "" || label === "" || seenSources.has(key)) {
      continue;
    }
    seenSources.add(key);
    const seenSections = new Set<string>();
    const sections: EmojiPickerSection[] = [];
    for (const section of source.sections) {
      const sKey = section.key.trim();
      const title = section.title.trim();
      if (sKey === "" || title === "" || seenSections.has(sKey)) {
        continue;
      }
      seenSections.add(sKey);
      const items = sanitizePickerItems(section.items);
      if (items.length === 0) {
        continue;
      }
      sections.push({ ...section, key: sKey, title, items });
    }
    out.push({ ...source, key, label, sections });
  }
  return out;
}

export function chunkItems<T>(items: ReadonlyArray<T>, columns: number): T[][] {
  const size = Math.max(1, Math.floor(columns));
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    rows.push(items.slice(i, i + size));
  }
  return rows;
}

/** Roving-focus destination index for grid arrow/Home/End navigation, or `-1` to leave upward. */
export function nextGridIndex(
  current: number,
  key: string,
  total: number,
  columns: number,
): number | undefined {
  if (total <= 0) {
    return undefined;
  }
  const cols = Math.max(1, Math.floor(columns));
  if (key === "ArrowRight") {
    return Math.min(total - 1, current + 1);
  }
  if (key === "ArrowLeft") {
    return Math.max(0, current - 1);
  }
  if (key === "ArrowDown") {
    return Math.min(total - 1, current + cols);
  }
  if (key === "ArrowUp") {
    return current - cols < 0 ? -1 : current - cols;
  }
  if (key === "Home") {
    return 0;
  }
  if (key === "End") {
    return total - 1;
  }
  return undefined;
}
