import { describe, expect, it } from "vite-plus/test";

import { searchUnicodeEmoji } from "./search";

describe("searchUnicodeEmoji", () => {
  it("ranks an exact label match first, prefix before contains", () => {
    const exact = searchUnicodeEmoji("thumbs up");
    expect(exact[0]?.key).toBe("1f44d");
    const prefix = searchUnicodeEmoji("thumb");
    expect(prefix[0]?.key).toBe("1f44d");
  });

  it("matches zh-Hans labels and keywords", () => {
    const hits = searchUnicodeEmoji("赞");
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.some((entry) => entry.key === "1f44d")).toBe(true);
  });

  it("an exact label outranks a keyword hit and a prefix outranks contains", () => {
    const hearts = searchUnicodeEmoji("heart");
    expect(hearts[0]?.labels.en).toContain("heart");
    const eyes = searchUnicodeEmoji("eyes");
    expect(eyes[0]?.key).toBe("1f440");
    const eye = searchUnicodeEmoji("eye").map((entry) => entry.key);
    expect(eye[0]).toBe("1f441");
    expect(eye.indexOf("1f440")).toBeGreaterThan(0);
  });

  it("honours the requested locales and falls back to English for a locale without a label", () => {
    expect(
      searchUnicodeEmoji("赞", { locales: ["zh-Hans"] }).some((entry) => entry.key === "1f44d"),
    ).toBe(true);
    expect(
      searchUnicodeEmoji("赞", { locales: ["en"] }).some((entry) => entry.key === "1f44d"),
    ).toBe(false);
    expect(() => searchUnicodeEmoji("thumbs up", { locales: ["fr"] })).not.toThrow();
    expect(searchUnicodeEmoji("thumbs up", { locales: ["fr"] })[0]?.key).toBe("1f44d");
  });

  it("returns empty for a blank query and never offers entries newer than Emoji 15.1", () => {
    expect(searchUnicodeEmoji("   ")).toHaveLength(0);
    expect(searchUnicodeEmoji("cracking").some((entry) => entry.key === "1faeb")).toBe(false);
  });

  it("treats inherited object property names as unsupported locales", () => {
    const keys = (entries: ReadonlyArray<{ key: string }>) => entries.map((entry) => entry.key);
    expect(keys(searchUnicodeEmoji("eyes", { locales: ["toString"] }))).toStrictEqual(
      keys(searchUnicodeEmoji("eyes", { locales: ["en"] })),
    );
  });

  it("honours the result limit", () => {
    expect(searchUnicodeEmoji("heart", { limit: 3 }).length).toBeLessThanOrEqual(3);
  });
});
