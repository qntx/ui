import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { KeyboardAvoid } from "./keyboard-avoid";

describe("KeyboardAvoid (web)", () => {
  it("renders children in a plain view", () => {
    render(
      <KeyboardAvoid testID="k" behavior="padding">
        <span data-testid="child" />
      </KeyboardAvoid>,
    );
    expect(screen.getByTestId("child")).toBeDefined();
    expect(screen.getByTestId("k").className).toContain("mv");
  });
});
