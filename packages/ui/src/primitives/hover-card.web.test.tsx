import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { HoverCard } from "./hover-card";
import { Text } from "./text";

describe("HoverCard (web)", () => {
  it("resets Text nesting inside the portaled content", async () => {
    render(
      <Text className="text-post" testID="outer">
        outer{" "}
        <HoverCard
          trigger={<Text testID="trigger">trigger</Text>}
          content={<Text testID="overlay">card text</Text>}
          openDelay={0}
        />
      </Text>,
    );
    // The trigger's Text is nested and inherits; the card is portaled out of that subtree.
    expect(screen.getByTestId("trigger").className).toBe("");
    // Base UI listens for mouseenter on its trigger wrapper — the span around the Text.
    fireEvent.mouseEnter(screen.getByTestId("trigger").parentElement!);
    const overlay = await screen.findByTestId("overlay");
    expect(overlay.getAttribute("class")).toBe("text-body");
  });

  it("exposes the popup as a labelled group", async () => {
    render(
      <HoverCard
        trigger={<Text testID="trigger">trigger</Text>}
        content={<Text testID="overlay">card text</Text>}
        openDelay={0}
        accessibilityLabel="Ada Owl profile preview"
        testID="preview"
      />,
    );
    fireEvent.mouseEnter(screen.getByTestId("trigger").parentElement!);
    const popup = await screen.findByRole("group", { name: "Ada Owl profile preview" });
    expect(popup.dataset["testid"]).toBe("preview");
  });
});
