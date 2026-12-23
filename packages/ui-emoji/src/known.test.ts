import { describe, expect, it } from "vite-plus/test";

import manifestData from "../data/manifest.json" with { type: "json" };
import { EMOJI_CATALOG } from "./catalog";
import { emojiGlyph } from "./known";
import { glyphOf } from "./sequence";

function catalogAndManifestKeys(): ReadonlyArray<string> {
  const keys: string[] = [];
  for (const entry of EMOJI_CATALOG) {
    keys.push(entry.key, ...Object.values(entry.skins ?? {}));
  }
  keys.push(...Object.keys(manifestData.emoji));
  return [...new Set(keys)];
}

describe("emojiGlyph", () => {
  it("accepts every catalog base and skin key and every manifest key", () => {
    for (const key of catalogAndManifestKeys()) {
      expect(emojiGlyph(glyphOf(key))).toBe(glyphOf(key));
    }
  });

  it.each([
    ["🇨"],
    ["©"],
    ["©️"],
    ["🏽"],
    ["❤"],
    ["❤️"],
    ["1️⃣"],
    ["#️⃣"],
    ["*️⃣"],
    ["🏴󠁧󠁢󠁥󠁮󠁧󠁿"],
    ["👨‍👩‍👧"],
    ["🧑🏻‍🤝‍🧑🏼"],
    ["🇨🇦"],
    ["👍🏽"],
  ])("accepts %s", (input) => {
    expect(emojiGlyph(input)).toBeDefined();
  });

  it.each([["a"], ["1"], ["#"], ["❤︎"], ["👨‍"], ["🏳️‍"], ["‍😀"], [""]])("rejects %s", (input) => {
    expect(() => emojiGlyph(input)).not.toThrow();
    expect(emojiGlyph(input)).toBeUndefined();
  });

  it("canonicalises the unqualified heart to the fully-qualified glyph", () => {
    expect(emojiGlyph("❤")).toBe("❤️");
    expect(emojiGlyph("❤️")).toBe("❤️");
    expect(emojiGlyph("©")).toBe("©️");
  });
});
