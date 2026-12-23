import { describe, expect, it } from "vite-plus/test";

import { decodeNativeTheme, encodeNativeTheme, nativeScheme, resolveTheme } from "./theme";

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

it.each([
  ["light", "light"],
  ["dark", "dark"],
  ["qntx-light", "light"],
  ["qntx-dark", "dark"],
] as const)("decodes %s for native surfaces", (theme, expected) => {
  expect(nativeScheme(theme)).toBe(expected);
});

it.each([
  ["meowl", "light", "light"],
  ["meowl", "dark", "dark"],
  ["qntx", "light", "qntx-light"],
  ["qntx", "dark", "qntx-dark"],
] as const)("round-trips %s %s through %s", (brand, theme, name) => {
  expect(encodeNativeTheme(brand, theme)).toBe(name);
  expect(decodeNativeTheme(name)).toStrictEqual({ brand, theme });
});
