import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { cleanup, fireEvent, render, screen } from "@testing-library/react-native";

import { haptics } from "../platform/haptics";
import { UiProvider } from "../provider/ui-provider";
import { NumericKeypad } from "./numeric-keypad";
import type { NumericKeypadProps } from "./numeric-keypad";

jest.mock("uniwind", () => jest.requireActual("../../testing/uniwind"));

afterEach(async () => {
  await cleanup();
  jest.restoreAllMocks();
});

async function renderKeypad(props: NumericKeypadProps): Promise<void> {
  await render(
    <UiProvider>
      <NumericKeypad {...props} />
    </UiProvider>,
  );
}

describe("NumericKeypad (native)", () => {
  it("fires onKey for digits and backspace", async () => {
    const onKey = jest.fn<(key: string) => void>();
    await renderKeypad({ onKey });
    await fireEvent.press(screen.getByTestId("keypad-5"));
    await fireEvent.press(screen.getByTestId("keypad-backspace"));
    expect(onKey.mock.calls).toStrictEqual([["5"], ["backspace"]]);
  });

  it("labels every key for VoiceOver", async () => {
    await renderKeypad({ onKey: jest.fn() });
    for (const digit of ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"]) {
      expect(screen.getByLabelText(digit)).toBeOnTheScreen();
    }
    expect(screen.getByLabelText("Delete")).toBeOnTheScreen();
  });

  it("renders and fires the decimal key when enabled", async () => {
    const onKey = jest.fn();
    await renderKeypad({ onKey, decimal: true });
    expect(screen.getByLabelText("Decimal point")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("keypad-decimal"));
    expect(onKey).toHaveBeenCalledWith("decimal");
  });

  it("ticks the selection haptic on each press", async () => {
    const selection = jest.spyOn(haptics, "selection");
    await renderKeypad({ onKey: jest.fn() });
    await fireEvent.press(screen.getByTestId("keypad-1"));
    expect(selection).toHaveBeenCalledTimes(1);
  });

  it("blocks presses when disabled", async () => {
    const onKey = jest.fn();
    await renderKeypad({ onKey, disabled: true });
    await fireEvent.press(screen.getByTestId("keypad-1"));
    expect(onKey).not.toHaveBeenCalled();
  });
});
