import { describe, expect, it, jest } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { Text, useWindowDimensions } from "react-native";

import { useBreakpoint } from "./use-breakpoint";

jest.mock("react-native", () => {
  const actual = jest.requireActual<Record<string, unknown>>("react-native");
  // Prototype-chained so the deprecated-export getters are not evaluated while building the mock.
  return Object.create(actual, {
    useWindowDimensions: { value: jest.fn(), enumerable: true, writable: true },
  });
});

const mocked = jest.mocked(useWindowDimensions);

function Probe(): ReactElement {
  return <Text testID="bp">{useBreakpoint()}</Text>;
}

function mockWidth(width: number): void {
  mocked.mockReturnValue({ width, height: 800, scale: 2, fontScale: 1 });
}

describe("useBreakpoint (native)", () => {
  it.each([
    [390, "base"],
    [600, "sm"],
    [1010, "md"],
    [1100, "lg"],
    [1400, "xl"],
  ])("maps width %i to %s", async (width, expected) => {
    mockWidth(width);
    await render(<Probe />);
    expect(screen.getByTestId("bp")).toHaveTextContent(expected);
  });
});
