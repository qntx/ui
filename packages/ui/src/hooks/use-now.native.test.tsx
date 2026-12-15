import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { act, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { Text } from "react-native";

import { useNow } from "./use-now";

function Clock({ intervalMs }: { intervalMs?: number | undefined }): ReactElement {
  return <Text>{useNow(intervalMs)}</Text>;
}

describe("useNow (native)", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it("returns the current unix time in seconds", async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-09-27T12:00:00Z"));
    await render(<Clock />);
    expect(screen.getByText("1790510400")).toBeOnTheScreen();
  });

  it("re-renders when the interval window advances", async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-09-27T12:00:00Z"));
    await render(<Clock intervalMs={60_000} />);
    await act(() => {
      jest.advanceTimersByTime(60_000);
    });
    expect(screen.getByText("1790510460")).toBeOnTheScreen();
  });
});
