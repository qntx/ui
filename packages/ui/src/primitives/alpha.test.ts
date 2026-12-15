import { describe, expect, it } from "vite-plus/test";

import { withAlpha } from "./alpha";

describe("withAlpha", () => {
  it("parses long and shorthand hex colors", () => {
    expect(withAlpha("#336699", 0.5)).toBe("rgba(51,102,153,0.5)");
    expect(withAlpha("#369", 0.25)).toBe("rgba(51,102,153,0.25)");
    expect(withAlpha("#336699cc", 0.75)).toBe("rgba(51,102,153,0.75)");
  });

  it("parses rgb and rgba colors", () => {
    expect(withAlpha("rgb(1, 2, 3)", 0.5)).toBe("rgba(1,2,3,0.5)");
    expect(withAlpha("rgba(4 5 6 / 50%)", 0.25)).toBe("rgba(4,5,6,0.25)");
  });

  it("passes unknown strings through and resolves absent colors to transparent", () => {
    expect(withAlpha("currentColor", 0.5)).toBe("currentColor");
    expect(withAlpha(undefined, 0.5)).toBe("transparent");
  });
});
