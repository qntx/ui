import { normalizeSequence } from "@qntx/ui-emoji";
import type { SkinTone } from "@qntx/ui-emoji";
import { baseEmojiKey, emojiEntry, tonedEmoji } from "@qntx/ui-emoji/catalog";

import type {
  EmojiPickerEmpty,
  EmojiPickerItem,
  EmojiPickerSection,
  EmojiPickerSectionAction,
  EmojiPickerSectionLayout,
  EmojiPickerSource,
} from "./emoji-picker.types";
import { safeEmojiUrl } from "./emoji-url";

export const PACK_COLUMNS = 4;
export const MEDIA_COLUMNS = 2;
export const DEFAULT_MEDIA_ROW_WIDTH = 320;
export const MEDIA_GAP = 4;
const MEDIA_ROW_MIN = 80;
const MEDIA_ROW_MAX = 240;
const MIN_MEDIA_CELL_WIDTH = 48;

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

function readString(raw: unknown, field: string): string {
  if (typeof raw !== "object" || raw === null) {
    return "";
  }
  const value: unknown = Reflect.get(raw, field);
  return typeof value === "string" ? value : "";
}

function readOptionalDimension(
  raw: unknown,
  field: string,
): { ok: true; value?: number } | { ok: false } {
  if (typeof raw !== "object" || raw === null) {
    return { ok: false };
  }
  const value: unknown = Reflect.get(raw, field);
  if (value === undefined) {
    return { ok: true };
  }
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return { ok: true, value };
  }
  return { ok: false };
}

function readOptionalTrimmedString(raw: unknown, field: string): string | undefined {
  const value = readString(raw, field).trim();
  return value === "" ? undefined : value;
}

function sanitizeSectionLayout(raw: unknown): EmojiPickerSectionLayout | undefined {
  return raw === "emoji" || raw === "pack" || raw === "media" ? raw : undefined;
}

function sanitizeSectionAction(raw: unknown): EmojiPickerSectionAction | undefined {
  if (typeof raw !== "object" || raw === null) {
    return undefined;
  }
  const label = readOptionalTrimmedString(raw, "label");
  const rawOnPress: unknown = Reflect.get(raw, "onPress");
  if (label === undefined || typeof rawOnPress !== "function") {
    return undefined;
  }
  const disabled = Reflect.get(raw, "disabled") === true;
  const testID = readOptionalTrimmedString(raw, "testID");
  return {
    label,
    onPress: () => {
      Reflect.apply(rawOnPress, raw, []);
    },
    ...(disabled ? { disabled: true } : {}),
    ...(testID === undefined ? {} : { testID }),
  };
}

function sanitizeSourceEmpty(raw: unknown): EmojiPickerEmpty | undefined {
  if (typeof raw !== "object" || raw === null) {
    return undefined;
  }
  const title = readOptionalTrimmedString(raw, "title");
  if (title === undefined) {
    return undefined;
  }
  const description = readOptionalTrimmedString(raw, "description");
  return {
    title,
    ...(description === undefined ? {} : { description }),
  };
}

function sanitizeSectionIcon(raw: unknown): EmojiPickerSection["icon"] {
  if (typeof raw !== "object" || raw === null) {
    return undefined;
  }
  const rawGlyph: unknown = Reflect.get(raw, "glyph");
  if (typeof rawGlyph === "string" && rawGlyph.trim() !== "") {
    return { glyph: rawGlyph };
  }
  const rawSrc: unknown = Reflect.get(raw, "src");
  const rawAlt: unknown = Reflect.get(raw, "alt");
  if (typeof rawSrc === "string" && typeof rawAlt === "string" && rawAlt.trim() !== "") {
    const src = safeEmojiUrl(rawSrc);
    if (src !== undefined) {
      return { src, alt: rawAlt };
    }
  }
  return undefined;
}

/** Applies a Fitzpatrick skin tone to a Unicode catalog glyph item; leaves other items unchanged. */
export function applySkinToneToItem(
  item: EmojiPickerItem,
  tone: SkinTone | undefined,
): EmojiPickerItem {
  if (item.kind !== "glyph") {
    return item;
  }
  const entry = emojiEntry(baseEmojiKey(normalizeSequence(item.glyph)));
  if (entry === undefined) {
    return item;
  }
  const { key, glyph } = tonedEmoji(entry, tone);
  if (key === item.key && glyph === item.glyph) {
    return item;
  }
  return { ...item, key, glyph };
}

/** Applies a Fitzpatrick skin tone across a list of picker items. */
export function applySkinToneToItems(
  items: ReadonlyArray<EmojiPickerItem>,
  tone: SkinTone | undefined,
): EmojiPickerItem[] {
  return items.map((item) => applySkinToneToItem(item, tone));
}

/** Applies a Fitzpatrick skin tone to every section of a picker source. */
export function applySkinToneToSource(
  source: EmojiPickerSource,
  tone: SkinTone | undefined,
): EmojiPickerSource {
  return {
    ...source,
    sections: source.sections.map((section) => ({
      ...section,
      items: applySkinToneToItems(section.items, tone),
    })),
  };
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
    const rawSrc: unknown = Reflect.get(raw, "src");
    const src = typeof rawSrc === "string" ? safeEmojiUrl(rawSrc) : undefined;
    if (src === undefined) {
      return undefined;
    }
    const rawStill: unknown = Reflect.get(raw, "stillSrc");
    let stillSrc: string | undefined;
    if (rawStill !== undefined) {
      if (typeof rawStill !== "string") {
        return undefined;
      }
      stillSrc = safeEmojiUrl(rawStill);
      if (stillSrc === undefined) {
        return undefined;
      }
    }
    const width = readOptionalDimension(raw, "width");
    const height = readOptionalDimension(raw, "height");
    if (!width.ok || !height.ok) {
      return undefined;
    }
    return {
      kind: "image",
      key,
      src,
      label,
      ...(stillSrc === undefined ? {} : { stillSrc }),
      ...(width.value === undefined ? {} : { width: width.value }),
      ...(height.value === undefined ? {} : { height: height.value }),
    };
  }
  return undefined;
}

/** Filters malformed entries and deduplicates items by `key`, keeping the first valid entry. */
export function sanitizePickerItems(items: ReadonlyArray<EmojiPickerItem>): EmojiPickerItem[] {
  const candidateItems: unknown = items;
  if (!Array.isArray(candidateItems)) {
    return [];
  }
  const seen = new Set<string>();
  const out: EmojiPickerItem[] = [];
  for (const raw of candidateItems) {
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
  const candidateSources: unknown = sources;
  if (!Array.isArray(candidateSources)) {
    return [];
  }
  const seenSources = new Set<string>();
  const out: EmojiPickerSource[] = [];
  for (const rawSource of candidateSources) {
    if (typeof rawSource !== "object" || rawSource === null) {
      continue;
    }
    const key = readString(rawSource, "key").trim();
    const label = readString(rawSource, "label").trim();
    if (key === "" || label === "" || seenSources.has(key)) {
      continue;
    }
    const rawSections: unknown = Reflect.get(rawSource, "sections");
    if (!Array.isArray(rawSections)) {
      continue;
    }
    seenSources.add(key);
    const seenSections = new Set<string>();
    const sections: EmojiPickerSection[] = [];
    for (const rawSection of rawSections) {
      if (typeof rawSection !== "object" || rawSection === null) {
        continue;
      }
      const sKey = readString(rawSection, "key").trim();
      const title = readString(rawSection, "title").trim();
      if (sKey === "" || title === "" || seenSections.has(sKey)) {
        continue;
      }
      const rawItems: unknown = Reflect.get(rawSection, "items");
      if (!Array.isArray(rawItems)) {
        continue;
      }
      const items = sanitizePickerItems(rawItems);
      const action = sanitizeSectionAction(Reflect.get(rawSection, "action"));
      if (items.length === 0 && action === undefined) {
        continue;
      }
      seenSections.add(sKey);
      const icon = sanitizeSectionIcon(Reflect.get(rawSection, "icon"));
      const layout = sanitizeSectionLayout(Reflect.get(rawSection, "layout"));
      const kicker = readOptionalTrimmedString(rawSection, "kicker");
      const subtitle = readOptionalTrimmedString(rawSection, "subtitle");
      sections.push({
        key: sKey,
        title,
        items,
        ...(icon === undefined ? {} : { icon }),
        ...(layout === undefined ? {} : { layout }),
        ...(kicker === undefined ? {} : { kicker }),
        ...(subtitle === undefined ? {} : { subtitle }),
        ...(action === undefined ? {} : { action }),
      });
    }
    const rawSearch: unknown = Reflect.get(rawSource, "search");
    const rawOnEndReached: unknown = Reflect.get(rawSource, "onEndReached");
    const rawSkinTones: unknown = Reflect.get(rawSource, "skinTones");
    const rawLoading = Reflect.get(rawSource, "loading") === true;
    const empty = sanitizeSourceEmpty(Reflect.get(rawSource, "empty"));
    const search =
      typeof rawSearch === "function"
        ? (query: string): ReadonlyArray<EmojiPickerItem> => {
            const result: unknown = Reflect.apply(rawSearch, rawSource, [query]);
            return Array.isArray(result) ? sanitizePickerItems(result) : [];
          }
        : undefined;
    const onEndReached =
      typeof rawOnEndReached === "function"
        ? (): void => {
            Reflect.apply(rawOnEndReached, rawSource, []);
          }
        : undefined;
    out.push({
      key,
      label,
      sections,
      ...(search === undefined ? {} : { search }),
      ...(rawSkinTones === true ? { skinTones: true } : {}),
      ...(rawLoading ? { loading: true } : {}),
      ...(empty === undefined ? {} : { empty }),
      ...(onEndReached === undefined ? {} : { onEndReached }),
    });
  }
  return out;
}

/** Returns a positive integer column count, falling back when `columns` is absent or non-finite. */
export function normalizeColumns(columns: number | undefined, fallback: number): number {
  if (columns === undefined || !Number.isFinite(columns)) {
    return fallback;
  }
  return Math.max(1, Math.floor(columns));
}

export function chunkItems<T>(items: ReadonlyArray<T>, columns: number): T[][] {
  const size = normalizeColumns(columns, 1);
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    rows.push(items.slice(i, i + size));
  }
  return rows;
}

const safeAspect = (aspect: number | undefined): number =>
  aspect !== undefined && Number.isFinite(aspect) && aspect > 0 ? aspect : 1;

const clampMediaHeight = (height: number): number =>
  Math.min(MEDIA_ROW_MAX, Math.max(MEDIA_ROW_MIN, height));

/** Aspect ratio (`width / height`) for a picker item; defaults to square (`1`) when absent. */
export function mediaItemAspect(item: EmojiPickerItem): number {
  if (
    item.kind === "image" &&
    item.width !== undefined &&
    item.height !== undefined &&
    item.width > 0 &&
    item.height > 0
  ) {
    return item.width / item.height;
  }
  return 1;
}

/**
 * Justified geometry for a 1–2 item media row: shares row width across item aspects and clamps
 * height to `[80, 240]` so rows do not reflow while remote media loads.
 */
export function mediaRowLayout(
  aspects: ReadonlyArray<number>,
  rowWidth: number,
): {
  readonly height: number;
  readonly widths: ReadonlyArray<number>;
  readonly stacked: boolean;
} {
  if (aspects.length === 0) {
    return { height: MEDIA_ROW_MIN, widths: [], stacked: false };
  }
  const available = Number.isFinite(rowWidth) && rowWidth > 0 ? rowWidth : DEFAULT_MEDIA_ROW_WIDTH;
  if (aspects.length === 1) {
    const aspect = safeAspect(aspects[0]);
    const height = clampMediaHeight(available / aspect);
    const scaled = height > available / aspect ? available : aspect * height;
    const width = Math.min(available, Math.max(MIN_MEDIA_CELL_WIDTH, scaled));
    return { height, widths: [width], stacked: false };
  }
  const first = safeAspect(aspects[0]);
  const second = safeAspect(aspects[1]);
  const maxAspect = Math.max(first, second);
  const normFirst = first / maxAspect;
  const normSecond = second / maxAspect;
  const normSum = normFirst + normSecond;
  const pairBudget = available - MEDIA_GAP;
  const rawFirst = pairBudget > 0 ? pairBudget * (normFirst / normSum) : 0;
  const rawSecond = pairBudget > 0 ? Math.max(0, pairBudget - rawFirst) : 0;
  if (
    pairBudget < MIN_MEDIA_CELL_WIDTH * 2 ||
    Math.min(rawFirst, rawSecond) < MIN_MEDIA_CELL_WIDTH
  ) {
    const height = clampMediaHeight(Math.min(available / first, available / second));
    return { height, widths: [available, available], stacked: true };
  }
  const scaledSum = maxAspect * normSum;
  const naturalHeight = Number.isFinite(scaledSum)
    ? pairBudget / scaledSum
    : pairBudget / maxAspect / normSum;
  const height = clampMediaHeight(naturalHeight);
  if (naturalHeight > MEDIA_ROW_MAX) {
    const w1 = Math.min(rawFirst, Math.max(MIN_MEDIA_CELL_WIDTH, first * height));
    const w2 = Math.min(rawSecond, Math.max(MIN_MEDIA_CELL_WIDTH, second * height));
    return { height, widths: [w1, w2], stacked: false };
  }
  return { height, widths: [rawFirst, rawSecond], stacked: false };
}

/**
 * Roving-focus destination index using 2D `(row, col)` across sections and partial rows, or `-1` to
 * leave upward.
 */
export function nextGridIndex(
  current: number,
  key: string,
  rowLengths: ReadonlyArray<number>,
): number | undefined {
  let total = 0;
  let row = -1;
  let col = 0;
  let rowStart = 0;
  for (let r = 0; r < rowLengths.length; r += 1) {
    const len = rowLengths[r] ?? 0;
    if (row === -1 && current >= total && current < total + len) {
      row = r;
      col = current - total;
      rowStart = total;
    }
    total += len;
  }
  if (total <= 0 || row === -1) {
    return undefined;
  }
  if (key === "ArrowRight") {
    return Math.min(total - 1, current + 1);
  }
  if (key === "ArrowLeft") {
    return Math.max(0, current - 1);
  }
  if (key === "ArrowDown") {
    if (row + 1 >= rowLengths.length) {
      return current;
    }
    const nextLen = rowLengths[row + 1] ?? 0;
    if (nextLen <= 0) {
      return current;
    }
    const nextRowStart = rowStart + (rowLengths[row] ?? 0);
    return nextRowStart + Math.min(col, nextLen - 1);
  }
  if (key === "ArrowUp") {
    if (row === 0) {
      return -1;
    }
    const prevLen = rowLengths[row - 1] ?? 0;
    if (prevLen <= 0) {
      return -1;
    }
    const prevRowStart = rowStart - prevLen;
    return prevRowStart + Math.min(col, prevLen - 1);
  }
  if (key === "Home") {
    return 0;
  }
  if (key === "End") {
    return total - 1;
  }
  return undefined;
}
