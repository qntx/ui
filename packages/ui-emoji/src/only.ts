import { emojiGlyph } from "./known";

const ZWJ = 0x200d;
const VS15 = 0xfe0e;
const VS16 = 0xfe0f;
const KEYCAP = 0x20e3;

const isRegional = (cp: number): boolean => cp >= 0x1f1e6 && cp <= 0x1f1ff;
const isSkinTone = (cp: number): boolean => cp >= 0x1f3fb && cp <= 0x1f3ff;
const isTagChar = (cp: number): boolean => cp >= 0xe0020 && cp <= 0xe007f;
const isWhitespace = (cp: number): boolean =>
  cp === 0x20 || cp === 0x09 || cp === 0x0a || cp === 0x0d || cp === 0xa0 || cp === 0x3000;

/**
 * The code points after `from` of one emoji cluster: an optional variation selector, a skin tone, a
 * subdivision-tag run and the combining keycap, then every `ZWJ`-joined element with the same
 * modifiers. Ends before the first code point the cluster cannot take — the caller checks the slice
 * against the catalog.
 */
function clusterEnd(cps: ReadonlyArray<number>, from: number): number {
  const n = cps.length;
  let j = from;
  const modifiers = (): void => {
    if (cps[j] === VS16 || cps[j] === VS15) {
      j += 1;
    }
    if (isSkinTone(cps[j] ?? -1)) {
      j += 1;
    }
    while (isTagChar(cps[j] ?? -1)) {
      j += 1;
    }
    if (cps[j] === KEYCAP) {
      j += 1;
    }
  };
  modifiers();
  while (j + 1 < n && cps[j] === ZWJ && !isWhitespace(cps[j + 1] ?? -1)) {
    j += 2;
    modifiers();
  }
  return j;
}

/**
 * The emoji glyphs `text` contains when it holds nothing but emoji and whitespace. Each cluster is
 * checked against the synchronous emoji grammar ({@link emojiGlyph}), which covers the whole
 * Unicode emoji set — flags, keycaps, subdivision tags, ZWJ and tone combos — so a Fluent gap (a
 * flag, a new or unknown ZWJ mix) still counts as emoji; it just renders as a system glyph.
 * `undefined` the moment a cluster is not an emoji: no `Intl.Segmenter`, no `\p{}` regex, so this
 * runs identically on Hermes.
 */
export function emojiOnlyText(text: string): ReadonlyArray<string> | undefined {
  // Spreading iterates code points, not UTF-16 units — exactly what the cluster scan indexes.
  // oxlint-disable-next-line typescript/no-misused-spread -- code points are the intent
  const cps = [...text].map((ch) => ch.codePointAt(0) ?? 0);
  const glyphs: string[] = [];
  const n = cps.length;
  let i = 0;
  while (i < n) {
    const cp = cps[i];
    if (cp === undefined) {
      break;
    }
    if (isWhitespace(cp)) {
      i += 1;
      continue;
    }
    // A stray joiner, selector, keycap or tag char is text, not emoji.
    if (cp === ZWJ || cp === VS15 || cp === VS16 || cp === KEYCAP || isTagChar(cp)) {
      return undefined;
    }
    // A regional-indicator pair is one flag; a lone indicator is still an emoji.
    const end = isRegional(cp) && isRegional(cps[i + 1] ?? -1) ? i + 2 : clusterEnd(cps, i + 1);
    const glyph = cps
      .slice(i, end)
      .map((point) => String.fromCodePoint(point))
      .join("");
    if (emojiGlyph(glyph) === undefined) {
      return undefined;
    }
    glyphs.push(glyph);
    i = end;
  }
  return glyphs;
}
