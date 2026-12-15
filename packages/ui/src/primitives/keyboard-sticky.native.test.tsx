import { describe, expect, it, jest } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";

import { KeyboardSticky } from "./keyboard-sticky";
import { Text } from "./text";

jest.mock("react-native-safe-area-context", () => ({
  ...jest.requireActual<Record<string, unknown>>("react-native-safe-area-context"),
  useSafeAreaInsets: () => ({ top: 0, bottom: 34, left: 0, right: 0 }),
}));

describe("KeyboardSticky (native)", () => {
  it("pads the content and slides the inset under the opened keyboard", async () => {
    await render(
      <KeyboardSticky safeAreaBottom offset={{ closed: -8, opened: 6 }} testID="ks">
        <Text>inside</Text>
      </KeyboardSticky>,
    );
    expect(screen.getByTestId("ks").props["offset"]).toStrictEqual({
      closed: -8,
      opened: 40,
    });
    const padded = screen.getByText("inside").parent;
    expect(padded?.props["style"]).toStrictEqual({ paddingBottom: 34 });
  });

  it("passes an explicit offset through untouched without safeAreaBottom", async () => {
    await render(
      <KeyboardSticky offset={{ closed: -8, opened: 6 }} testID="ks">
        <Text>inside</Text>
      </KeyboardSticky>,
    );
    expect(screen.getByTestId("ks").props["offset"]).toStrictEqual({ closed: -8, opened: 6 });
    expect(screen.getByText("inside").parent?.props["style"]).not.toStrictEqual({
      paddingBottom: 34,
    });
  });
});
