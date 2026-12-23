import { describe, expect, it } from "vite-plus/test";

import { BUNDLED_EMOJI } from "./bundled-native.gen";
import { bundledEmoji, emojiResolution } from "./data.native";
import type { EmojiArt } from "./resolution";

describe("emoji data (native loader)", () => {
  it("maps bundled keys to Metro asset modules", () => {
    const art: EmojiArt = {
      type: "animated",
      key: "1f600",
      still: { sha256: "sha", bytes: 1, bundled: true },
      animated: { sha256: "sha2", bytes: 1, durationMs: 100 },
    };
    expect(bundledEmoji(art)).toBe(BUNDLED_EMOJI["1f600"]);
  });

  it("resolves from statically bundled shards without an async load", () => {
    const resolution = emojiResolution("😀");
    expect(resolution?.type).toBe("animated");
    expect((resolution as EmojiArt).still.sha256.length).toBeGreaterThan(0);
  });

  it("resolves a catalog key that is not in the bundled stills table", () => {
    const toned = emojiResolution("👍🏽");
    expect(toned?.type).not.toBe("system");
  });
});
