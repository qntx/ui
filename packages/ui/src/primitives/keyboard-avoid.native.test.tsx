import { describe, expect, it } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";

import { KeyboardAvoid } from "./keyboard-avoid";
import { Text } from "./text";

describe("KeyboardAvoid (native)", () => {
  it("renders children with behavior", async () => {
    await render(
      <KeyboardAvoid testID="k" behavior="padding">
        <Text>inside</Text>
      </KeyboardAvoid>,
    );
    expect(screen.getByTestId("k")).toBeOnTheScreen();
    expect(screen.getByText("inside")).toBeOnTheScreen();
  });
});
