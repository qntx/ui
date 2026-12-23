import { describe, expect, it } from "vite-plus/test";

import { emojiOnlyText } from "./only";

describe("emojiOnlyText", () => {
  it.each([
    ["🦉", ["🦉"]],
    ["🦉🔥", ["🦉", "🔥"]],
    ["🦉 🔥 ✨", ["🦉", "🔥", "✨"]],
    ["  🦉\n🔥\t", ["🦉", "🔥"]],
    ["👨‍👩‍👧", ["👨‍👩‍👧"]],
    ["🧑‍🧑‍🧒‍🧒", ["🧑‍🧑‍🧒‍🧒"]],
    ["👍🏽", ["👍🏽"]],
    ["🏳️‍🌈🏳️‍⚧️", ["🏳️‍🌈", "🏳️‍⚧️"]],
    ["🇨🇳", ["🇨🇳"]],
    ["🇨🇳🇺🇸", ["🇨🇳", "🇺🇸"]],
    ["1️⃣#️⃣*️⃣", ["1️⃣", "#️⃣", "*️⃣"]],
    ["🏴󠁧󠁢󠁥󠁮󠁧󠁿", ["🏴󠁧󠁢󠁥󠁮󠁧󠁿"]],
    ["❤", ["❤"]],
    ["🇨", ["🇨"]],
    ["©️", ["©️"]],
    ["©", ["©"]],
    ["🏽", ["🏽"]],
  ])("emoji-only %s → %j", (input, expected) => {
    expect(emojiOnlyText(input)).toStrictEqual(expected);
  });

  it.each(["a", "🦉a", "a🦉", "1", "#", "🦉!", "see :owl:", "❤︎", "👨‍", "🏳️‍"])(
    "not emoji-only: %j",
    (input) => {
      expect(() => emojiOnlyText(input)).not.toThrow();
      expect(emojiOnlyText(input)).toBeUndefined();
    },
  );

  it("rejects a long unsupported sequence without overflowing the call stack", () => {
    const input = `${"😀\u200D".repeat(70000)}x`;
    expect(() => emojiOnlyText(input)).not.toThrow();
    expect(emojiOnlyText(input)).toBeUndefined();
  });

  it.each(["", "   "])("no emoji at all: %j", (input) => {
    expect(emojiOnlyText(input)).toStrictEqual([]);
  });
});
