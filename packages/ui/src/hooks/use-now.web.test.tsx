import { render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { NowContext, useNow } from "./use-now";

function Clock({ intervalMs }: { intervalMs?: number | undefined }): ReactElement {
  return <span data-testid="now">{useNow(intervalMs)}</span>;
}

describe("useNow", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns the current unix time in seconds", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-09-27T12:00:00Z"));
    render(<Clock />);
    expect(screen.getByTestId("now").textContent).toBe("1790510400");
  });

  it("re-renders when the interval window advances", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-09-27T12:00:00Z"));
    render(<Clock intervalMs={60_000} />);
    expect(screen.getByTestId("now").textContent).toBe("1790510400");
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(screen.getByTestId("now").textContent).toBe("1790510460");
  });

  it("floors the window so a 10-second-old note stays 'now' past a boundary", () => {
    vi.useFakeTimers();
    // 10 s after a minute boundary: the quantized now is the boundary, so a
    // timestamp 10 s old still diffs to < 60 s and formats as "now".
    vi.setSystemTime(new Date("2026-09-27T12:00:10Z"));
    render(<Clock />);
    expect(screen.getByTestId("now").textContent).toBe("1790510400");
  });

  it("shares one module-level ticker across instances", () => {
    vi.useFakeTimers();
    const setIntervalSpy = vi.spyOn(globalThis, "setInterval");
    render(
      <>
        <Clock />
        <Clock intervalMs={5000} />
      </>,
    );
    expect(setIntervalSpy).toHaveBeenCalledTimes(1);
    setIntervalSpy.mockRestore();
  });

  it("returns the pinned value under NowContext and subscribes to nothing", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-09-27T12:00:00Z"));
    const setIntervalSpy = vi.spyOn(globalThis, "setInterval");
    render(
      <NowContext value={1_234_567}>
        <Clock />
      </NowContext>,
    );
    expect(screen.getByTestId("now").textContent).toBe("1234567");
    act(() => {
      vi.advanceTimersByTime(300_000);
    });
    expect(screen.getByTestId("now").textContent).toBe("1234567");
    expect(setIntervalSpy).not.toHaveBeenCalled();
    setIntervalSpy.mockRestore();
  });
});
