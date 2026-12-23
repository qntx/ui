import { describe, expect, it } from "vite-plus/test";

import { createEmojiPlayback } from "./playback";

describe("createEmojiPlayback", () => {
  it("caps concurrent playback and frees slots on release", () => {
    const playback = createEmojiPlayback(6);
    for (let index = 0; index < 6; index += 1) {
      expect(playback.acquire(`k${index}`)).toBe(true);
    }
    expect(playback.acquire("k7")).toBe(false);
    expect(playback.size()).toBe(6);
    playback.release("k0");
    expect(playback.acquire("k7")).toBe(true);
    expect(playback.playing("k7")).toBe(true);
  });

  it("re-acquiring a held id is free", () => {
    const playback = createEmojiPlayback(1);
    expect(playback.acquire("a")).toBe(true);
    expect(playback.acquire("a")).toBe(true);
    expect(playback.size()).toBe(1);
  });
});
