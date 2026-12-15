import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import { PixelRatio } from "react-native";

import { fontScale } from "@qntx/ui-tokens";

import { GrowingTextInput } from "./growing-text-input";

jest.mock("uniwind", () => jest.requireActual("../../testing/uniwind"));

afterEach(() => {
  jest.restoreAllMocks();
});

describe("GrowingTextInput (native)", () => {
  it("caps the input text at the content font scale like every Text", async () => {
    await render(
      <GrowingTextInput
        value=""
        onChangeText={() => undefined}
        accessibilityLabel="input"
        testID="input"
      />,
    );
    expect(screen.getByTestId("input")).toHaveProp("maxFontSizeMultiplier", fontScale.content);
  });

  it("passes an explicit font cap to TextInput as a prop, not a style", async () => {
    await render(
      <GrowingTextInput
        accessibilityLabel="Message"
        testID="input"
        value=""
        onChangeText={() => {}}
        maxFontSizeMultiplier={2}
      />,
    );
    expect(screen.getByTestId("input")).toHaveProp("maxFontSizeMultiplier", 2);
  });

  it("grows the row cap with the effective font scale, up to the content cap", async () => {
    jest.spyOn(PixelRatio, "getFontScale").mockReturnValue(3);
    await render(
      <GrowingTextInput
        value=""
        onChangeText={() => undefined}
        accessibilityLabel="input"
        maxRows={4}
        testID="input"
      />,
    );
    const rowHeight = 20;
    const verticalPadding = 16;
    expect(screen.getByTestId("input")).toHaveStyle({
      maxHeight: fontScale.content * rowHeight * 4 + verticalPadding,
    });
  });

  it("scales the maxRows height cap by the custom row height and explicit cap", async () => {
    await render(
      <GrowingTextInput
        accessibilityLabel="Message"
        testID="input"
        value=""
        onChangeText={() => {}}
        maxRows={6}
        lineHeight={22}
        maxFontSizeMultiplier={fontScale.content}
      />,
    );
    const style = screen.getByTestId("input").props["style"] as { maxHeight: number };
    expect(style.maxHeight).toBeCloseTo(
      6 * 22 * Math.min(PixelRatio.getFontScale(), fontScale.content) + 16,
      1,
    );
  });
});
