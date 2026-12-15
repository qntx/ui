import { render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { useDebouncedValue } from "./use-debounced-value";

function Echo({ value }: { value: string }): ReactElement {
  return <span data-testid="echo">{useDebouncedValue(value, 300)}</span>;
}

describe("useDebouncedValue", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("mirrors the value after the delay", () => {
    vi.useFakeTimers();
    const { rerender } = render(<Echo value="a" />);
    expect(screen.getByTestId("echo").textContent).toBe("a");
    rerender(<Echo value="ab" />);
    expect(screen.getByTestId("echo").textContent).toBe("a");
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(screen.getByTestId("echo").textContent).toBe("ab");
  });

  it("resets the timer on each change", () => {
    vi.useFakeTimers();
    const { rerender } = render(<Echo value="a" />);
    rerender(<Echo value="ab" />);
    act(() => {
      vi.advanceTimersByTime(200);
    });
    rerender(<Echo value="abc" />);
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.getByTestId("echo").textContent).toBe("a");
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(screen.getByTestId("echo").textContent).toBe("abc");
  });
});
