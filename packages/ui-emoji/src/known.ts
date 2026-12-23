import { EMOJI_CHARACTERS, MODIFIER_BASES } from "./known.gen";
import { rangeSet } from "./ranges";
import { codePointsOf, glyphOf, normalizeSequence } from "./sequence";

const ZWJ = 0x200d;
const KEYCAP = 0x20e3;
const TAG_BASE = 0x1f3f4;
const TAG_END = 0xe007f;

const isRegional = (cp: number): boolean => cp >= 0x1f1e6 && cp <= 0x1f1ff;
const isTone = (cp: number): boolean => cp >= 0x1f3fb && cp <= 0x1f3ff;
const isKeycapBase = (cp: number): boolean =>
  cp === 0x23 || cp === 0x2a || (cp >= 0x30 && cp <= 0x39);

const isEmojiCharacter = rangeSet(EMOJI_CHARACTERS);
const isModifierBase = rangeSet(MODIFIER_BASES);

/** One ZWJ element: a lone emoji character, or a modifier base carrying one skin tone. */
function elementQualifies(element: ReadonlyArray<number>): boolean {
  const [first, second] = element;
  if (element.length === 1 && first !== undefined) {
    return isEmojiCharacter(first);
  }
  if (element.length === 2 && first !== undefined && second !== undefined) {
    return isModifierBase(first) && isTone(second);
  }
  return false;
}

/**
 * The canonical fully-qualified glyph `input` groups under when it is a well-formed emoji sequence
 * (the UTS #51 grammar over the catalog's character sets), so `❤` and `❤️` merge into one `❤️`.
 * `undefined` for arbitrary text, malformed sequences and text presentation (U+FE0E) — a `#` or a
 * digit only becomes an emoji inside a keycap sequence, so canonicalising blindly would rewrite
 * `#1`. Unlike the art resolver this needs no generated table beyond the tiny range sets, so it is
 * available synchronously from the first render.
 */
export function emojiGlyph(input: string): string | undefined {
  if (input.includes("\uFE0E")) {
    return undefined;
  }
  const cps = codePointsOf(input);
  if (cps.length === 0) {
    return undefined;
  }
  const [head, second] = cps;
  const flag = cps.length === 2 && cps.every(isRegional);
  const keycap = cps.length === 2 && second === KEYCAP && head !== undefined && isKeycapBase(head);
  const tag =
    head === TAG_BASE &&
    cps.length > 2 &&
    cps.at(-1) === TAG_END &&
    cps.slice(1, -1).every((cp) => cp >= 0xe0020 && cp <= 0xe007e);
  let qualifies = flag || keycap || tag;
  if (!qualifies) {
    const elements: number[][] = [];
    let current: number[] = [];
    for (const cp of cps) {
      if (cp === ZWJ) {
        elements.push(current);
        current = [];
      } else {
        current.push(cp);
      }
    }
    elements.push(current);
    // A leading, trailing or doubled joiner produces an empty element, which never qualifies.
    qualifies = elements.every(elementQualifies);
  }
  return qualifies ? glyphOf(normalizeSequence(input)) : undefined;
}
