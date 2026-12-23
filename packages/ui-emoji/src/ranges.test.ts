import { describe, expect, it } from "vite-plus/test";

import { decodeRanges, inRanges, rangeSet } from "./ranges";

describe("decodeRanges", () => {
  it("decodes delta-hex tokens into inclusive ranges", () => {
    expect(decodeRanges("a9 5 1f8e+2")).toStrictEqual([
      [0xa9, 0xa9],
      [0xae, 0xae],
      [0x203c, 0x203e],
    ]);
  });
});

describe("inRanges", () => {
  const ranges = decodeRanges("a9 5 1f8e+2");

  it.each([
    [0xa9, true],
    [0xaa, false],
    [0xae, true],
    [0x203c, true],
    [0x203e, true],
    [0x203f, false],
    [0x20, false],
  ])("U+%X in range → %s", (cp, expected) => {
    expect(inRanges(ranges, cp)).toBe(expected);
  });
});

describe("rangeSet", () => {
  it("decodes lazily and answers membership", () => {
    const member = rangeSet("a9 5 1f8e+2");
    expect(member(0x203d)).toBe(true);
    expect(member(0x203f)).toBe(false);
  });
});
