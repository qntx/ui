import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import { StyleSheet, Text, useWindowDimensions } from "react-native";

import { fontScale } from "@qntx/ui-tokens";

import { TextField } from "./text-field";

jest.mock("uniwind", () => jest.requireActual("../../testing/uniwind"));

jest.mock("react-native", () => {
  const actual = jest.requireActual<Record<string, unknown>>("react-native");
  // Prototype-chained so the deprecated-export getters are not evaluated while building the mock.
  return Object.create(actual, {
    useWindowDimensions: { value: jest.fn(), enumerable: true, writable: true },
  });
});

const windowDimensions = jest.mocked(useWindowDimensions);

function mockFontScale(scale: number): void {
  windowDimensions.mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: scale });
}

describe("TextField (native)", () => {
  beforeEach(() => {
    mockFontScale(1);
  });

  it("caps the single-line input text at the content font scale like every Text", async () => {
    await render(
      <TextField label="Comment" testID="input" value="gm" onChangeText={() => undefined} />,
    );
    expect(screen.getByTestId("input")).toHaveProp("maxFontSizeMultiplier", fontScale.content);
  });

  it.each([
    [2, fontScale.content],
    [1, 1],
    [0.8, 1],
  ])("scales the single-line field metrics from font scale %s to %s", async (system, cap) => {
    mockFontScale(system);
    await render(
      <TextField label="Comment" testID="input" value="gm" onChangeText={() => undefined} />,
    );
    const style = StyleSheet.flatten(screen.getByTestId("input").props["style"]);
    expect(style?.height).toBe(56 * cap);
    expect(style?.paddingTop).toBe(16 * cap);
  });

  it("caps the multiline input text at the content font scale too", async () => {
    await render(
      <TextField label="Note" multiline testID="input" value="gm" onChangeText={() => undefined} />,
    );
    expect(screen.getByTestId("input")).toHaveProp("maxFontSizeMultiplier", fontScale.content);
  });

  it("renders trailing content inside a single-line field and reserves its width", async () => {
    await render(
      <TextField
        label="Recipient"
        testID="input"
        value=""
        trailing={<Text>Paste</Text>}
        onChangeText={() => undefined}
      />,
    );
    expect(screen.getByText("Paste")).toBeOnTheScreen();
    expect(screen.getByText("Recipient")).toHaveProp("numberOfLines", 1);
    expect(screen.getByTestId("input")).toHaveProp(
      "className",
      "text-ink text-body bg-surface rounded-xl ps-4 pe-12",
    );
  });
});
