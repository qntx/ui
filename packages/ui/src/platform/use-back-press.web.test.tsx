import { fireEvent, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { useBackPress } from "./use-back-press.web";

describe("useBackPress (web)", () => {
  it("calls back on Escape while enabled", () => {
    const onBack = vi.fn();
    renderHook(() => {
      useBackPress(true, onBack);
    });
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("ignores Escape while disabled", () => {
    const onBack = vi.fn();
    renderHook(() => {
      useBackPress(false, onBack);
    });
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onBack).not.toHaveBeenCalled();
  });
});
