import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { IconButton, IconButtonFace } from "./icon-button";

describe("IconButton (web)", () => {
  it("fires onPress and exposes its label", () => {
    const onPress = vi.fn();
    render(<IconButton icon="share" accessibilityLabel="Share" onPress={onPress} />);
    fireEvent.click(screen.getByRole("button", { name: "Share" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("blocks presses when disabled", () => {
    const onPress = vi.fn();
    render(<IconButton icon="share" accessibilityLabel="Share" disabled onPress={onPress} />);
    const button = screen.getByRole("button", { name: "Share" });
    expect(button).toHaveProperty("disabled", true);
    expect(button.className).toContain("opacity-50");
    fireEvent.click(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it("stays pressable when accessibilityDisabled", () => {
    const onPress = vi.fn();
    render(
      <IconButton
        icon="emoji"
        accessibilityLabel="Emoji"
        accessibilityDisabled
        onPress={onPress}
      />,
    );
    const button = screen.getByRole("button", { name: "Emoji" });
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect(button.className).toContain("opacity-40");
    fireEvent.click(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("extends the click target past a small circle", () => {
    const { container } = render(
      <IconButton icon="close" size="xs" accessibilityLabel="Close" onPress={vi.fn()} />,
    );
    const hit = container.querySelector("button span[aria-hidden]");
    expect(hit?.getAttribute("style")).toContain("inset: -12px");
  });

  it("sizes the circle from the token scale", () => {
    const { container } = render(
      <IconButton icon="close" size="md" accessibilityLabel="Close" onPress={vi.fn()} />,
    );
    const circle = container.querySelector("button > div.rounded-full");
    expect(circle?.getAttribute("style")).toContain("width: 36px");
  });

  it("paints variant fills and glyph colors", () => {
    const { container, rerender } = render(
      <IconButton icon="plus" variant="primary" accessibilityLabel="Add" onPress={vi.fn()} />,
    );
    expect(container.querySelector("button > div")?.className).toContain("bg-primary");
    expect(container.querySelector("svg")?.getAttribute("class")).toContain("text-on-primary");
    rerender(
      <IconButton
        icon="plus"
        variant="plain"
        tone="muted"
        accessibilityLabel="Add"
        onPress={vi.fn()}
      />,
    );
    expect(container.querySelector("svg")?.getAttribute("class")).toContain("text-icon-muted");
  });

  it("marks the toggle state with aria-pressed", () => {
    render(
      <IconButton
        icon="bookmarks"
        variant="scrim"
        accessibilityLabel="Bookmark"
        checked
        onPress={vi.fn()}
        testID="bookmark"
      />,
    );
    expect(screen.getByTestId("bookmark").getAttribute("aria-pressed")).toBe("true");
  });

  it("renders the face without a pressable", () => {
    const { container } = render(<IconButtonFace icon="more" testID="face" />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(container.querySelector("svg")).not.toBeNull();
    expect(screen.getByTestId("face")).toBeDefined();
  });
});
