import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { cleanup, render, screen } from "@testing-library/react-native";

import { SegmentedControl } from "./segmented-control";

jest.mock("uniwind", () => jest.requireActual("../../testing/uniwind"));

const OPTIONS = [
  { value: "all", label: "Everything" },
  { value: "mentions", label: "Mentions and replies" },
] as const;

afterEach(async () => {
  await cleanup();
});

describe("SegmentedControl accessibility sizing (native)", () => {
  it("floors the track with min-h so wrapped labels can grow it", async () => {
    await render(
      <SegmentedControl
        options={[...OPTIONS]}
        value="all"
        onChange={() => undefined}
        accessibilityLabel="Filter"
        testID="filter"
      />,
    );
    const className = screen.getByTestId("filter").props["className"] as string;
    expect(className).not.toMatch(/(^|\s)h-(\d|\[)/);
    expect(className).toContain("min-h-9");
    expect(className).toContain("bg-line-strong");
  });

  it("lets the labels wrap instead of clipping at the segment edge", async () => {
    await render(
      <SegmentedControl
        options={[...OPTIONS]}
        value="all"
        onChange={() => undefined}
        accessibilityLabel="Filter"
      />,
    );
    for (const option of OPTIONS) {
      const label = screen.getByText(option.label);
      expect(label.props["numberOfLines"]).toBeUndefined();
      expect(label.props["className"]).toContain("text-center");
    }
  });

  it("paints the selected segment with the primary fill and on-primary label", async () => {
    await render(
      <SegmentedControl
        options={[...OPTIONS]}
        value="all"
        onChange={() => undefined}
        accessibilityLabel="Filter"
      />,
    );
    const selected = screen.getByRole("radio", { name: "Everything" });
    expect(selected.props["className"]).toContain("bg-primary");
    const selectedLabel = screen.getByText("Everything");
    expect(selectedLabel.props["className"]).toContain("text-on-primary");
    const unselectedLabel = screen.getByText("Mentions and replies");
    expect(unselectedLabel.props["className"]).toContain("text-ink");
  });
});
