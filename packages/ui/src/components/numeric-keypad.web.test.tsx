import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { UiProvider } from "../provider/ui-provider";
import { NumericKeypad } from "./numeric-keypad";

describe("NumericKeypad (web)", () => {
  it("labels every key with its digit and Delete", () => {
    render(
      <UiProvider>
        <NumericKeypad onKey={vi.fn()} />
      </UiProvider>,
    );
    for (const digit of ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"]) {
      expect(screen.getByRole("button", { name: digit })).toBeDefined();
    }
    expect(screen.getByRole("button", { name: "Delete" })).toBeDefined();
  });

  it("fires onKey for digits and backspace", () => {
    const onKey = vi.fn();
    render(
      <UiProvider>
        <NumericKeypad onKey={onKey} />
      </UiProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "5" }));
    fireEvent.click(screen.getByRole("button", { name: "0" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(onKey.mock.calls).toStrictEqual([["5"], ["0"], ["backspace"]]);
  });

  it("exposes testIDs per key", () => {
    render(
      <UiProvider>
        <NumericKeypad onKey={vi.fn()} testID="pay-pad" />
      </UiProvider>,
    );
    expect(screen.getByTestId("pay-pad-7")).toBeDefined();
    expect(screen.getByTestId("pay-pad-backspace")).toBeDefined();
  });

  it("blocks presses and marks the keys disabled", () => {
    const onKey = vi.fn();
    render(
      <UiProvider>
        <NumericKeypad disabled onKey={onKey} />
      </UiProvider>,
    );
    const key = screen.getByRole("button", { name: "5" });
    expect(key).toHaveProperty("disabled", true);
    fireEvent.click(key);
    expect(onKey).not.toHaveBeenCalled();
  });

  it("renders and fires the decimal key when enabled", () => {
    const onKey = vi.fn();
    render(
      <UiProvider>
        <NumericKeypad decimal onKey={onKey} />
      </UiProvider>,
    );
    const decimal = screen.getByRole("button", { name: "Decimal point" });
    expect(decimal.textContent).toBe(".");
    fireEvent.click(decimal);
    expect(onKey).toHaveBeenCalledWith("decimal");
  });

  it("reads the decimal label and separator from the provider", () => {
    render(
      <UiProvider locale="fr" strings={{ decimalPoint: "Virgule" }}>
        <NumericKeypad decimal onKey={vi.fn()} />
      </UiProvider>,
    );
    expect(screen.getByRole("button", { name: "Virgule" }).textContent).toBe(",");
  });

  it("leaves the bottom-left cell empty and unfocusable", () => {
    render(
      <UiProvider>
        <NumericKeypad onKey={vi.fn()} />
      </UiProvider>,
    );
    expect(screen.getAllByRole("button")).toHaveLength(11);
  });
});
