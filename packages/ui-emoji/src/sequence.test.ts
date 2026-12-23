import { describe, expect, it } from "vite-plus/test";

import { EMOJI_CATALOG } from "./catalog";
import { glyphOf, normalizeSequence, skinToneOf, withSkinTone } from "./sequence";

describe("normalizeSequence", () => {
  it("strips FE0F and joins lowercase hex", () => {
    expect(normalizeSequence("❤️")).toBe("2764");
    expect(normalizeSequence("❤")).toBe("2764");
    expect(normalizeSequence("👍🏽")).toBe("1f44d-1f3fd");
  });
});

describe("glyphOf", () => {
  it("restores FE0F on text-presentation defaults — the fully-qualified sequence", () => {
    expect(glyphOf("2764")).toBe("❤️");
    expect(glyphOf("2764")).toBe("❤\uFE0F");
    expect(glyphOf("0023-20e3")).toBe("#️⃣");
    expect(glyphOf("2764-200d-1f525")).toBe("❤️\u200D🔥");
    expect(glyphOf("1f3f3-200d-1f308")).toBe("🏳️\u200D🌈");
  });

  it("skips FE0F directly before a skin-tone modifier", () => {
    expect(glyphOf("270c-1f3fb")).toBe("✌🏻");
    expect(glyphOf("1f44d-1f3fd")).toBe("👍🏽");
  });

  it("reproduces the catalog glyph for every entry — all fully qualified", () => {
    for (const entry of EMOJI_CATALOG) {
      expect(glyphOf(entry.key)).toBe(entry.glyph);
    }
  });

  it("builds a long fully-qualified glyph without spreading it into one call", () => {
    const key = Array.from({ length: 70000 }, () => "1f600").join("-200d-");
    expect(() => glyphOf(key)).not.toThrow();
  });

  it("normalizing a catalog sequence twice equals normalizing it once", () => {
    for (const entry of EMOJI_CATALOG) {
      const once = normalizeSequence(entry.glyph);
      expect(normalizeSequence(glyphOf(once))).toBe(once);
    }
  });
});

describe("skin tones", () => {
  it("extracts and rebuilds tone keys", () => {
    expect(skinToneOf("1f44d-1f3fd")).toBe("1f3fd");
    expect(skinToneOf("1f44d")).toBeUndefined();
    expect(withSkinTone("1f44d", "1f3fd")).toBe("1f44d-1f3fd");
  });
});
