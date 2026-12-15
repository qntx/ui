import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { ScreenSettledContext, useScreenSettled } from "./screen-settled";

describe("useScreenSettled", () => {
  it("defaults to settled on web and routes without a provider", () => {
    const { result } = renderHook(() => useScreenSettled());
    expect(result.current).toBe(true);
  });

  it("reads a provider's unsettled value", () => {
    const { result } = renderHook(() => useScreenSettled(), {
      wrapper: ({ children }) => (
        <ScreenSettledContext value={false}>{children}</ScreenSettledContext>
      ),
    });
    expect(result.current).toBe(false);
  });
});
