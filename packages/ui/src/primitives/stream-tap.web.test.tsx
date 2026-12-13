import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { StreamTap } from "./stream-tap.web";

// The layer itself renders no test id — the child bubbles clicks to it, matching real usage.
function renderLayer(onSingleTap: () => void, onDoubleTap: () => void): HTMLElement {
  render(
    <StreamTap onSingleTap={onSingleTap} onDoubleTap={onDoubleTap}>
      <div data-testid="surface" />
    </StreamTap>,
  );
  return screen.getByTestId("surface");
}

describe("StreamTap", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("fires a single tap after the double-tap window", () => {
    const onSingleTap = vi.fn();
    const onDoubleTap = vi.fn();
    const surface = renderLayer(onSingleTap, onDoubleTap);
    fireEvent.click(surface);
    expect(onSingleTap).not.toHaveBeenCalled();
    vi.advanceTimersByTime(300);
    expect(onSingleTap).toHaveBeenCalledTimes(1);
    expect(onDoubleTap).not.toHaveBeenCalled();
  });

  it("cancels the pending single tap when a double click lands inside the window", () => {
    const onSingleTap = vi.fn();
    const onDoubleTap = vi.fn();
    const surface = renderLayer(onSingleTap, onDoubleTap);
    fireEvent.click(surface);
    fireEvent.doubleClick(surface);
    vi.advanceTimersByTime(500);
    expect(onSingleTap).not.toHaveBeenCalled();
    expect(onDoubleTap).toHaveBeenCalledTimes(1);
    // The burst anchors at the tap point, surface-local.
    const point = onDoubleTap.mock.calls[0]?.[0] as { x: number; y: number };
    expect(point.x).toBeTypeOf("number");
    expect(point.y).toBeTypeOf("number");
  });
});
