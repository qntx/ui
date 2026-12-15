import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vite-plus/test";

import { NATIVE_ENTRY, utilities } from "./support";

// Uniwind registers themeable colors as `unset` placeholders so Tailwind emits the utilities and
// resolves them per theme at runtime. The `--color-*: initial` reset must not wipe those
// registrations — when it does, every color class silently compiles to nothing on native.
describe("Uniwind stylesheet theme tokens", () => {
  const CLASSES = [
    "bg-surface",
    "bg-overlay",
    "bg-toast",
    "bg-primary",
    "bg-danger-fill",
    "text-ink",
    "text-ink-secondary",
    "text-muted",
    "text-danger",
    "text-on-primary",
    "text-on-toast",
    "underline",
    "border-line",
    "border-line-strong",
    "shadow-popover",
  ];

  it("emits color utilities for themeable tokens", async () => {
    const css = await utilities(NATIVE_ENTRY, CLASSES);
    for (const cls of CLASSES) {
      expect(css).toContain(`.${cls} `);
    }
  });

  // RN resolves a single fontFamily name — the CSS stack would render the proportional system
  // font, so the stylesheet pins a real family per platform.
  it("resolves font-mono to a real family per platform", () => {
    const css = readFileSync(join(import.meta.dirname, "../generated/uniwind.css"), "utf8");
    expect(css).toContain("--font-mono: Menlo;");
    expect(css).toMatch(/@variant android \{[^}]*--font-mono: monospace;/);
  });
});
