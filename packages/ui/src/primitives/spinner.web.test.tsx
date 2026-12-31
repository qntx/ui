import { render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { describe, expect, it } from "vite-plus/test";

import { testStrings } from "../../test-support/strings";
import { Button } from "../components/button";
import { UiProvider } from "../provider/ui-provider";
import type { SpinnerGlyphProps } from "./spinner.types";
import { Spinner } from "./spinner.web";

/** A product glyph: a product passes to draw its own loader. */
function TestGlyph({ size, accessibilityLabel, testID }: SpinnerGlyphProps): ReactElement {
  return (
    <span
      role="progressbar"
      aria-label={accessibilityLabel}
      data-glyph={size}
      data-testid={testID}
    />
  );
}

describe("Spinner", () => {
  it("draws the neutral arc as a labelled progressbar by default", () => {
    render(
      <UiProvider strings={testStrings}>
        <Spinner testID="spinner" />
      </UiProvider>,
    );
    const spinner = screen.getByRole("progressbar", { name: "Loading" });
    expect(spinner.tagName).toBe("svg");
    expect(spinner.getAttribute("class")).toContain("size-6");
    expect(spinner.querySelector("animateTransform")).not.toBeNull();
  });

  it("takes its label from the provider's strings", () => {
    render(
      <UiProvider strings={{ ...testStrings, loading: "Chargement" }}>
        <Spinner size="sm" />
      </UiProvider>,
    );
    expect(screen.getByRole("progressbar", { name: "Chargement" })).toBeDefined();
  });

  it("renders the provider's glyph with the resolved size and label", () => {
    render(
      <UiProvider strings={testStrings} spinner={TestGlyph}>
        <Spinner size="lg" testID="spinner" />
      </UiProvider>,
    );
    const glyph = screen.getByTestId("spinner");
    expect(glyph.dataset["glyph"]).toBe("lg");
    expect(glyph.getAttribute("aria-label")).toBe("Loading");
  });

  it("draws the provider's glyph inside a loading Button", () => {
    render(
      <UiProvider strings={testStrings} spinner={TestGlyph}>
        <Button label="Save" loading onPress={() => undefined} />
      </UiProvider>,
    );
    expect(document.querySelector("[data-glyph]")).not.toBeNull();
    expect(document.querySelector("svg.qntx-spinner")).toBeNull();
  });
});
