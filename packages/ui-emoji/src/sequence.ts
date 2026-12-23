/**
 * Sequence/key helpers for emoji code points. A key is lowercase hex code points joined with `-`
 * and no FE0F variation selectors; `glyphOf` rebuilds the fully-qualified sequence from a key.
 */
import { FE0F_CODEPOINTS } from "./qualified.gen";
import { rangeSet } from "./ranges";

const isFe0f = rangeSet(FE0F_CODEPOINTS);

export type SkinTone = "1f3fb" | "1f3fc" | "1f3fd" | "1f3fe" | "1f3ff";

const TONES = new Set<string>(["1f3fb", "1f3fc", "1f3fd", "1f3fe", "1f3ff"]);
const isSkinTone = (v: string): v is SkinTone => TONES.has(v);

const FE0F = 0xfe0f;

/** The input's code points with FE0F variation selectors stripped. */
export function codePointsOf(input: string): ReadonlyArray<number> {
  // oxlint-disable-next-line no-misused-spread -- code-point iteration is intentional here.
  return [...input].map((ch) => ch.codePointAt(0) ?? 0).filter((cp) => cp !== FE0F && cp !== 0);
}

/** Lowercase hex code points joined with `-`, FE0F stripped — the catalog/asset key form. */
export function normalizeSequence(input: string): string {
  return codePointsOf(input)
    .map((cp) => cp.toString(16))
    .join("-");
}

/** The trailing skin-tone modifier a key carries, if any. */
export function skinToneOf(key: string): SkinTone | undefined {
  const last = key.split("-").at(-1);
  return last !== undefined && isSkinTone(last) ? last : undefined;
}

/** `baseKey` with the tone modifier appended — `1f44d` + `1f3fd` → `1f44d-1f3fd`. */
export function withSkinTone(baseKey: string, tone: SkinTone): string {
  return `${baseKey}-${tone}`;
}

/**
 * The fully-qualified glyph a key encodes — `2764` → `❤️`, `1f600-1f3fd` → the toned emoji. FE0F
 * follows every text-presentation-default code point except one directly before a skin-tone
 * modifier, which already forces emoji presentation (`270c-1f3fb` → `✌🏻`, not `✌️🏻`).
 */
export function glyphOf(key: string): string {
  const parts = key.split("-").map((h) => Number.parseInt(h, 16));
  const out: number[] = [];
  for (const [i, cp] of parts.entries()) {
    out.push(cp);
    const next = parts[i + 1];
    if (isFe0f(cp) && (next === undefined || next < 0x1f3fb || next > 0x1f3ff)) {
      out.push(FE0F);
    }
  }
  return out.map((cp) => String.fromCodePoint(cp)).join("");
}
