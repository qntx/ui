import { describe, expect, it } from "vite-plus/test";

import { GENERATOR_CHECKS } from "./check-generated.ts";

describe("generator checks", () => {
  it("covers tokens, icons and gallery generators in check mode", () => {
    expect(GENERATOR_CHECKS.map((check) => check.name)).toStrictEqual([
      "ui-tokens",
      "ui-icons",
      "gallery",
    ]);
    for (const check of GENERATOR_CHECKS) {
      expect(check.command).toContain("--check");
    }
  });
});
