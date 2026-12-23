import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import type { ColorRole } from "@qntx/ui-tokens";
import { core, contrastViolations } from "@qntx/ui-tokens/build";

import { colorRoles } from "../generated/tokens.gen";
import { SegmentedControl } from "./segmented-control";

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
    expect(
      contrastViolations({
        ...core,
        brands: { meowl: core.brands.meowl },
        contrast: [
          [trackFill, "bg.canvas", 1.15],
          [trackFill, "bg.surface", 1.15],
          [thumbFill, trackFill, 3],
          [resolveClass(unselectedLabel, "text"), trackFill, 4.5],
          [resolveClass(selectedLabel, "text"), thumbFill, 4.5],
        ],
      }),
    ).toStrictEqual([]);
  });
});
