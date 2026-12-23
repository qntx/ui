import { describe, expect, it } from "vite-plus/test";

import {
  EMOJI_CATALOG,
  PICKER_MAX_EMOJI_VERSION,
  baseEmojiKey,
  emojiCategories,
  emojiEntry,
  emojiLabel,
  tonedEmoji,
} from "./catalog";
import { normalizeSequence } from "./sequence";

describe("catalog keys", () => {
  it("every key equals normalizeSequence(glyph) and resolves back to its entry", () => {
    for (const entry of EMOJI_CATALOG) {
      const key = normalizeSequence(entry.glyph);
      expect(entry.key).toBe(key);
      expect(emojiEntry(key)?.key).toBe(entry.key);
    }
    const fe0f = EMOJI_CATALOG.find((entry) => entry.key.includes("fe0f"));
    expect(fe0f).toBeUndefined();
  });

  it("a FE0F-bearing glyph round-trips glyph → key → entry", () => {
    const key = normalizeSequence("❤️");
    const entry = emojiEntry(key);
    expect(entry?.glyph).toBe("❤️");
    expect(emojiEntry(normalizeSequence("🏄‍♂️"))).toBeDefined();
    expect(emojiEntry("not-a-key")).toBeUndefined();
  });
});

describe("catalog labels", () => {
  it("keys labels and keywords by locale", () => {
    const thumbs = emojiEntry("1f44d");
    expect(thumbs?.labels).toStrictEqual({ en: "thumbs up", "zh-Hans": "拇指向上" });
    expect(thumbs?.keywords.en).toContain("like");
    expect(thumbs?.keywords["zh-Hans"]).toContain("赞");
  });

  it("uses the requested locale and falls back to English without throwing", () => {
    const thumbs = emojiEntry("1f44d");
    expect(thumbs).toBeDefined();
    expect(emojiLabel(thumbs!, "zh-Hans")).toBe("拇指向上");
    expect(emojiLabel(thumbs!, "en")).toBe("thumbs up");
    expect(() => emojiLabel(thumbs!, "fr")).not.toThrow();
    expect(emojiLabel(thumbs!, "fr")).toBe("thumbs up");
  });
});

describe("baseEmojiKey", () => {
  it("rolls a skin-variant key up to its base entry, base and unknown keys unchanged", () => {
    expect(baseEmojiKey("1f44d")).toBe("1f44d");
    expect(baseEmojiKey("1f44d-1f3fd")).toBe("1f44d");
    expect(baseEmojiKey("not-a-key")).toBe("not-a-key");
  });
});

describe("emoji catalog", () => {
  it("lists categories in order with entries", () => {
    const cats = emojiCategories();
    expect(cats.length).toBeGreaterThanOrEqual(8);
    expect(cats[0]?.key).toBe("smileys");
    expect(cats.at(-1)?.key).toBe("flags");
  });

  it("tones a skin-capable entry and returns the base otherwise", () => {
    const thumbs = emojiEntry("1f44d");
    expect(thumbs).toBeDefined();
    const toned = tonedEmoji(thumbs!, "1f3fd");
    expect(toned.key).toBe("1f44d-1f3fd");
    expect(toned.glyph).toBe("👍🏽");
    expect(tonedEmoji(thumbs!, undefined).key).toBe("1f44d");
  });

  it("the picker never offers entries newer than Emoji 15.1", () => {
    for (const cat of emojiCategories()) {
      for (const entry of cat.entries) {
        expect(entry.version).toBeLessThanOrEqual(PICKER_MAX_EMOJI_VERSION);
      }
    }
    const smileys = emojiCategories().find((cat) => cat.key === "smileys");
    expect(smileys?.entries.some((entry) => entry.key === "1faeb")).toBe(false);
    expect(emojiEntry("1faeb")).toBeDefined();
  });
});
