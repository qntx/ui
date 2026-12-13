import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { useState } from "react";
import { describe, expect, it, vi } from "vite-plus/test";

import { Slider } from "./slider.web";

function Controlled({ onCommit }: { onCommit?: (value: number) => void }): ReactElement {
  const [value, setValue] = useState(0.2);
  return (
    <Slider
      variant="scrubber"
      label="Seek"
      min={0}
      max={10}
      step={0.1}
      value={value}
      testID="scrubber"
      onValueChange={setValue}
      onValueCommit={(next) => {
        onCommit?.(next);
      }}
    />
  );
}

describe("Slider variant=scrubber", () => {
  it("paints the scrim chrome on track, indicator and thumb", () => {
    render(
      <Slider
        variant="scrubber"
        label="Seek"
        min={0}
        max={10}
        value={2}
        testID="scrubber"
        onValueChange={() => undefined}
      />,
    );
    const root = screen.getByTestId("scrubber");
    const classes = [...root.querySelectorAll("*")].map((el) => el.className);
    expect(classes.some((name) => name.includes("bg-on-scrim/30"))).toBe(true);
    expect(classes.filter((name) => name.includes("bg-on-scrim")).length).toBeGreaterThan(0);
  });

  it("paints the ink chrome on a light surface when tone is ink", () => {
    render(
      <Slider
        variant="scrubber"
        tone="ink"
        label="Seek"
        min={0}
        max={10}
        value={2}
        testID="scrubber"
        onValueChange={() => undefined}
      />,
    );
    const root = screen.getByTestId("scrubber");
    const classes = [...root.querySelectorAll("*")].map((el) => el.className);
    expect(classes.some((name) => name.includes("bg-line-strong"))).toBe(true);
    expect(classes.some((name) => name.includes("bg-ink"))).toBe(true);
    expect(classes.some((name) => name.includes("bg-on-scrim"))).toBe(false);
  });

  it("anchors the track to the bottom edge of the touch row", () => {
    render(
      <Slider
        variant="scrubber"
        label="Seek"
        min={0}
        max={10}
        value={2}
        testID="scrubber"
        onValueChange={() => undefined}
      />,
    );
    const root = screen.getByTestId("scrubber");
    const track = [...root.querySelectorAll<HTMLElement>("*")].find((el) =>
      el.className.includes("bottom-0"),
    )!;
    // Base UI sets position: relative inline on the track — the scrubber must override it
    // inline or bottom-0 is a no-op and the line floats at the top of the row.
    expect(track.style.position).toBe("absolute");
  });

  it("commits keyboard steps through onValueCommit", () => {
    const onCommit = vi.fn();
    render(<Controlled onCommit={onCommit} />);
    const input = screen.getByTestId("scrubber").querySelector("input[type='range']")!;
    fireEvent.keyDown(input, { key: "ArrowRight" });
    fireEvent.keyUp(input, { key: "ArrowRight" });
    expect(onCommit).toHaveBeenCalled();
  });

  it("reports onScrubStart and onScrubEnd around a pointer drag", () => {
    const onScrubStart = vi.fn();
    const onScrubEnd = vi.fn();
    render(
      <Slider
        variant="scrubber"
        label="Seek"
        min={0}
        max={10}
        value={2}
        testID="scrubber"
        onValueChange={() => undefined}
        onScrubStart={onScrubStart}
        onScrubEnd={onScrubEnd}
      />,
    );
    const root = screen.getByTestId("scrubber");
    fireEvent.pointerDown(root);
    expect(onScrubStart).toHaveBeenCalledTimes(1);
    fireEvent.pointerUp(root);
    expect(onScrubEnd).toHaveBeenCalledTimes(1);
  });
});
