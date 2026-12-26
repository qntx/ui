import { describe, expect, it } from "vite-plus/test";

import { resolveTheme } from "./theme";

describe("resolveTheme", () => {
  it.each([
    ["system", false, "light"],
    ["system", true, "dark"],
    ["light", false, "light"],
    ["light", true, "light"],
    ["dark", false, "dark"],
    ["dark", true, "dark"],
  ] as const)("%s/systemDark=%s → %s", (theme, systemDark, expected) => {
    expect(resolveTheme(theme, systemDark)).toBe(expected);
  });
});
