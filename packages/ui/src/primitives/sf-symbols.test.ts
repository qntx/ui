import { describe, expect, it } from "vite-plus/test";

import { sfSymbolOf } from "./sf-symbols";

describe("sfSymbolOf", () => {
  it("maps core icons to their SwiftUI symbol", () => {
    expect(sfSymbolOf("home")).toBe("house");
  });

  it("uses a product glyph's symbol and allows it to be text-only", () => {
    const glyph = { viewBox: "0 0 24 24", grid: 24, line: [] };
    expect(sfSymbolOf({ ...glyph, sfSymbol: "star" })).toBe("star");
    expect(sfSymbolOf(glyph)).toBeUndefined();
  });
});
