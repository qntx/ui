import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import type { ColorRole } from "@qntx/ui-tokens";
import { colors } from "@qntx/ui-tokens";
import { core, contrastViolations } from "@qntx/ui-tokens/build";

import { colorRoles } from "../generated/tokens.gen";
import { SegmentedControl } from "./segmented-control";

function channels(input: string): [number, number, number, number] {
  if (input.startsWith("#")) {
    return [
      Number.parseInt(input.slice(1, 3), 16),
      Number.parseInt(input.slice(3, 5), 16),
      Number.parseInt(input.slice(5, 7), 16),
      1,
    ];
  }
  const rgba = /^rgba\((\d+),(\d+),(\d+),([\d.]+)\)$/.exec(input);
  if (rgba === null) {
    throw new Error(`cannot composite ${input}`);
  }
  const [, red, green, blue, alpha] = rgba;
  if (red === undefined || green === undefined || blue === undefined || alpha === undefined) {
    throw new Error(`cannot composite ${input}`);
  }
  return [Number(red), Number(green), Number(blue), Number(alpha)];
}

function composite(foreground: string, background: string): string {
  const [fgRed, fgGreen, fgBlue, fgAlpha] = channels(foreground);
  const [bgRed, bgGreen, bgBlue, bgAlpha] = channels(background);
  const alpha = fgAlpha + bgAlpha * (1 - fgAlpha);
  const channel = (fg: number, bg: number): number =>
    Math.round((fg * fgAlpha + bg * bgAlpha * (1 - fgAlpha)) / alpha);
  return `#${[channel(fgRed, bgRed), channel(fgGreen, bgGreen), channel(fgBlue, bgBlue)]
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase()}`;
}

function resolveClass(element: HTMLElement, prefix: "bg" | "text"): ColorRole {
  const roles: Readonly<Record<string, ColorRole>> = colorRoles;
  for (const name of element.classList) {
    if (name.startsWith(`${prefix}-`)) {
      const role = roles[name.slice(prefix.length + 1)];
      if (role !== undefined) {
        return role;
      }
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

    const trackFill = resolveClass(track, "bg");
    const thumbFill = resolveClass(thumb!, "bg");
    const unselectedText = resolveClass(unselectedLabel, "text");
    const selectedText = resolveClass(selectedLabel, "text");
    for (const backing of ["bg.canvas", "bg.surface"] as const) {
      const composited = {
        ...core.theme.colors,
        [trackFill]: {
          light: composite(colors.web.light[trackFill], colors.web.light[backing]),
          dark: composite(colors.web.dark[trackFill], colors.web.dark[backing]),
        },
      };
      expect(
        contrastViolations({
          ...core,
          theme: { ...core.theme, colors: composited },
          contrast: [
            [thumbFill, trackFill, 3],
            [unselectedText, trackFill, 4.5],
            [selectedText, thumbFill, 4.5],
          ],
        }),
      ).toStrictEqual([]);
    }
  });
});
