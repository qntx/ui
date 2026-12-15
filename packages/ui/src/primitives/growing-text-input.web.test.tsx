import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { GrowingTextInput } from "./growing-text-input.web";

describe("GrowingTextInput onKeyDown (web)", () => {
  it("forwards the four keys and prevents default when the handler returns true", () => {
    const onKeyDown = vi.fn((_key: string) => true);
    render(
      <GrowingTextInput
        value=""
        onChangeText={() => undefined}
        accessibilityLabel="input"
        onKeyDown={onKeyDown}
        testID="input"
      />,
    );
    const input = screen.getByTestId("input");
    for (const key of ["ArrowUp", "ArrowDown", "Enter", "Escape"] as const) {
      const event = fireEvent.keyDown(input, { key });
      expect(event).toBe(false); // prevented
    }
    expect(onKeyDown.mock.calls.map(([k]) => k)).toStrictEqual([
      "ArrowUp",
      "ArrowDown",
      "Enter",
      "Escape",
    ]);
  });

  it("ignores other keys, Shift+Enter and IME composition, and keeps default on false", () => {
    const onKeyDown = vi.fn(() => false);
    render(
      <GrowingTextInput
        value=""
        onChangeText={() => undefined}
        accessibilityLabel="input"
        onKeyDown={onKeyDown}
        testID="input"
      />,
    );
    const input = screen.getByTestId("input");
    fireEvent.keyDown(input, { key: "a" });
    fireEvent.keyDown(input, { key: "Enter", shiftKey: true });
    fireEvent.keyDown(input, { key: "Enter", isComposing: true });
    fireEvent.keyDown(input, { key: "Enter", keyCode: 229 });
    expect(onKeyDown).not.toHaveBeenCalled();
    expect(fireEvent.keyDown(input, { key: "Enter" })).toBe(true); // not prevented
    expect(onKeyDown).toHaveBeenCalledWith("Enter");
  });
});
