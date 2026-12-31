import { afterEach, describe, expect, it } from "@jest/globals";
import { cleanup, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { View } from "react-native";

import { testStrings } from "../../test-support/strings";
import { Button } from "../components/button";
import { UiProvider } from "../provider/ui-provider";
import { Spinner } from "./spinner";
import type { SpinnerGlyphProps } from "./spinner.types";

afterEach(async () => {
  await cleanup();
});

/** A product glyph proving the provider slot owns the whole loader. */
function TestGlyph({ size, accessibilityLabel }: SpinnerGlyphProps): ReactElement {
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      testID={`glyph-${size}`}
    />
  );
}

describe("Spinner (native)", () => {
  it("draws the neutral arc with its loading label", async () => {
    await render(
      <UiProvider strings={testStrings}>
        <Spinner testID="spinner" />
      </UiProvider>,
    );
    expect(screen.getByLabelText("Loading")).toBeOnTheScreen();
    expect(screen.getByTestId("spinner")).toHaveStyle({ width: 24, height: 24 });
  });

  it("renders the provider's glyph, inside a loading Button too", async () => {
    await render(
      <UiProvider spinner={TestGlyph} strings={{ ...testStrings, loading: "Chargement" }}>
        <Spinner />
        <Button label="Save" loading onPress={() => undefined} />
      </UiProvider>,
    );
    expect(screen.getByTestId("glyph-md")).toBeOnTheScreen();
    expect(screen.getByTestId("glyph-sm")).toBeOnTheScreen();
    expect(screen.getAllByLabelText("Chargement").length).toBeGreaterThanOrEqual(2);
  });
});
