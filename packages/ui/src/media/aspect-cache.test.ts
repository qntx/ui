import { describe, expect, it } from "vite-plus/test";

import { knownAspect, rememberAspect } from "./aspect-cache";

describe("aspect-cache", () => {
  it("remembers a ratio by url and returns it on read", () => {
    rememberAspect("https://m.test/a.png", 0.5625);
    expect(knownAspect("https://m.test/a.png")).toBe(0.5625);
  });

  it("ignores non-finite and non-positive ratios", () => {
    rememberAspect("https://m.test/bad-nan.png", Number.NaN);
    rememberAspect("https://m.test/bad-inf.png", Number.POSITIVE_INFINITY);
    rememberAspect("https://m.test/bad-neg.png", -2);
    rememberAspect("https://m.test/bad-zero.png", 0);
    expect(knownAspect("https://m.test/bad-nan.png")).toBeUndefined();
    expect(knownAspect("https://m.test/bad-inf.png")).toBeUndefined();
    expect(knownAspect("https://m.test/bad-neg.png")).toBeUndefined();
    expect(knownAspect("https://m.test/bad-zero.png")).toBeUndefined();
  });

  it("overwrites a stale ratio", () => {
    rememberAspect("https://m.test/c.png", 1);
    rememberAspect("https://m.test/c.png", 2);
    expect(knownAspect("https://m.test/c.png")).toBe(2);
  });

  it("evicts the least recently used entry past capacity", () => {
    for (let i = 0; i < 1001; i += 1) {
      rememberAspect(`https://m.test/lru-${i}.png`, 1.5);
    }
    expect(knownAspect("https://m.test/lru-0.png")).toBeUndefined();
    expect(knownAspect("https://m.test/lru-1000.png")).toBe(1.5);
  });

  it("a read refreshes recency", () => {
    for (let i = 0; i < 1001; i += 1) {
      rememberAspect(`https://m.test/hit-${i}.png`, 1.5);
    }
    // lru-0 was evicted, but refreshing hit-1 through reads keeps it alive under more writes.
    expect(knownAspect("https://m.test/hit-1.png")).toBe(1.5);
    for (let i = 1001; i < 1002; i += 1) {
      rememberAspect(`https://m.test/hit-${i}.png`, 1.5);
    }
    expect(knownAspect("https://m.test/hit-1.png")).toBe(1.5);
  });
});
