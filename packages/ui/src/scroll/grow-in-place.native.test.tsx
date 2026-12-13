import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, renderHook } from "@testing-library/react-native";

import { useGrowInPlaceHold } from "./grow-in-place";

describe("useGrowInPlaceHold", () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it("suspends position maintenance in the same update that applies the growth", async () => {
    const { result } = await renderHook(() => useGrowInPlaceHold());
    expect(result.current.suspended).toBe(false);
    const grow = jest.fn();
    await act(() => {
      result.current.growInPlace(grow);
    });
    expect(grow).toHaveBeenCalledTimes(1);
    expect(result.current.suspended).toBe(true);
  });

  it("resumes at the list's next content-size report", async () => {
    const { result } = await renderHook(() => useGrowInPlaceHold());
    await act(() => {
      result.current.growInPlace(() => undefined);
    });
    await act(() => {
      result.current.settled();
    });
    expect(result.current.suspended).toBe(false);
  });

  it("resumes on the fallback timer when no size report arrives", async () => {
    const { result } = await renderHook(() => useGrowInPlaceHold());
    await act(() => {
      result.current.growInPlace(() => undefined);
    });
    await act(() => {
      jest.advanceTimersByTime(499);
    });
    expect(result.current.suspended).toBe(true);
    await act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(result.current.suspended).toBe(false);
  });
});
