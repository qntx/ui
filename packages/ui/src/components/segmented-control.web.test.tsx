import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { colors } from "@qntx/ui-tokens";
import { contrastRatio } from "@qntx/ui-tokens/build";

import { SegmentedControl } from "./segmented-control";

const THEMES = ["light", "dark"] as const;
type Theme = (typeof THEMES)[number];
type ColorName = keyof (typeof colors)["light"];
const PAGE_FILLS: ReadonlyArray<ColorName> = ["base", "card"];

const camel = (kebab: string): string =>
  kebab.replaceAll(/-([a-z])/g, (_match, char: string) => char.toUpperCase());

/** The unprefixed `bg-*`/`text-*` class on an element, resolved to its hex in `theme`. */
function resolveClass(element: HTMLElement, prefix: "bg" | "text", theme: Theme): string {
  const names = (element.getAttribute("class") ?? "")
    .split(/\s+/)
    .filter((name) => name.startsWith(`${prefix}-`) && !name.includes(":"));
  for (const name of names) {
    const token = camel(name.slice(prefix.length + 1));
    const hex = (colors[theme] as Record<string, string>)[token];
    if (hex !== undefined) {
      return hex;
    }
  }
  throw new Error(`no ${prefix}-* colour class on ${element.outerHTML}`);
}

describe("SegmentedControl contrast (web)", () => {
  it("holds the track, thumb and label pairs on both page fills and themes", () => {
    render(
      <SegmentedControl
        options={[
          { value: "all", label: "Everything" },
          { value: "mentions", label: "Mentions and replies" },
        ]}
        value="all"
        onChange={() => undefined}
        accessibilityLabel="Filter"
      />,
    );
    const track = screen.getByRole("radiogroup");
    const segments = within(track).getAllByRole("radio");
    const thumb = segments.find((segment) => segment.getAttribute("aria-checked") === "true");
    const rest = segments.find((segment) => segment.getAttribute("aria-checked") !== "true");
    expect(thumb).toBeDefined();
    expect(rest).toBeDefined();
    const selectedLabel = within(thumb!).getByText("Everything");
    const unselectedLabel = within(rest!).getByText("Mentions and replies");

    for (const theme of THEMES) {
      const trackFill = resolveClass(track, "bg", theme);
      const thumbFill = resolveClass(thumb!, "bg", theme);
      const selectedInk = resolveClass(selectedLabel, "text", theme);
      const unselectedInk = resolveClass(unselectedLabel, "text", theme);
      for (const page of PAGE_FILLS) {
        const pageFill = colors[theme][page];
        // The sunken track must step off the page at least as far as the card-on-base step the
        // visual language uses for containers (≈1.16 dark / 1.24 light); 1.15 is that floor.
        expect(contrastRatio(trackFill, pageFill)).toBeGreaterThanOrEqual(1.15);
        // The selected thumb is the state indicator: 3:1 against its track.
        expect(contrastRatio(thumbFill, trackFill)).toBeGreaterThanOrEqual(3);
        // Both labels need AA text contrast on their own fill.
        expect(contrastRatio(unselectedInk, trackFill)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(selectedInk, thumbFill)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
