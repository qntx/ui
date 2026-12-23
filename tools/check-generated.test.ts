import { describe, expect, it } from "vite-plus/test";

import { GENERATOR_CHECKS } from "./check-generated.ts";

describe("generator checks", () => {
  it("covers tokens, icons, gallery and emoji generators in check mode", () => {
    expect(GENERATOR_CHECKS.map((check) => check.name)).toStrictEqual([
      "ui-tokens",
      "ui-icons",
      "gallery",
      "ui-emoji",
    ]);
    for (const check of GENERATOR_CHECKS) {
      expect(check.command).toContain("--check");
    }
  });

  it("checks ui-emoji offline from the repository root", () => {
    const emoji = GENERATOR_CHECKS.find((check) => check.name === "ui-emoji");
    expect(emoji).toStrictEqual({
      name: "ui-emoji",
      cwd: ".",
      command: ["bun", "tools/gen-emoji.ts", "--check"],
    });
  });
});
