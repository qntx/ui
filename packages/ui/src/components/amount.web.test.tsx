import { render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { describe, expect, it } from "vite-plus/test";

import { UiProvider } from "../provider/ui-provider";
import { Amount } from "./amount";
import type { AmountProps } from "./amount";

function renderAmount(props: AmountProps): ReturnType<typeof render> {
  const ui: ReactElement = (
    <UiProvider>
      <Amount {...props} />
    </UiProvider>
  );
  return render(ui);
}

describe("Amount (web)", () => {
  it.each([
    ["hero", ["text-hero", "font-extrabold"]],
    ["display", ["text-display", "font-bold"]],
    ["row", ["text-md", "font-semibold"]],
    ["inline", ["text-xs"]],
  ] as const)("applies the %s size classes", (size, expected) => {
    renderAmount({ value: "2,100", unit: "sats", size, testID: "amount" });
    for (const expectedClass of expected) {
      expect(screen.getByTestId("amount").getAttribute("class")).toContain(expectedClass);
    }
    expect(screen.getByTestId("amount").getAttribute("class")).toContain("tabular-nums");
  });

  it("steps display down to 4xl beyond ten characters", () => {
    renderAmount({ value: "1,284,703,261.58", size: "display", testID: "amount" });
    expect(screen.getByTestId("amount").getAttribute("class")).toContain("text-4xl");
    expect(screen.getByTestId("amount").getAttribute("class")).not.toContain("text-display");
  });

  it.each([
    ["999999999", "text-hero"],
    ["1000000000", "text-display"],
    ["100000000000", "text-display"],
    ["1000000000000", "text-4xl"],
    ["1000000000000000", "text-4xl"],
    ["10000000000000000", "text-2xl"],
  ])("uses the hero step class for %s characters", (value, expected) => {
    renderAmount({ value, size: "hero", testID: "amount" });
    expect(screen.getByTestId("amount").getAttribute("class")).toContain(expected);
  });

  it("keeps hero at twelve characters before stepping down", () => {
    renderAmount({ value: "100000000000", size: "hero", testID: "amount" });
    expect(screen.getByTestId("amount").getAttribute("class")).not.toContain("text-4xl");
  });

  it("lays hero and display out as shrink-to-fit single lines", () => {
    const first = renderAmount({ value: "2,100", size: "hero", testID: "hero" });
    expect(screen.getByTestId("hero").style.whiteSpace).toBe("nowrap");
    expect(screen.getByTestId("hero").style.overflow).toBe("hidden");
    first.unmount();
    renderAmount({ value: "2,100", size: "display", testID: "display" });
    expect(screen.getByTestId("display").style.whiteSpace).toBe("nowrap");
  });

  it("keeps row amounts on one line instead of breaking the number", () => {
    renderAmount({ value: "1,000,000,000.123456", size: "row", testID: "amount" });
    expect(screen.getByTestId("amount").style.whiteSpace).toBe("nowrap");
  });

  it("steps display down to 2xl beyond sixteen characters", () => {
    renderAmount({
      value: "1,284,703,261,234",
      prefix: "US$",
      fraction: ".58",
      size: "display",
      testID: "amount",
    });
    expect(screen.getByTestId("amount").getAttribute("class")).toContain("text-2xl");
    expect(screen.getByTestId("amount").getAttribute("class")).not.toContain("text-4xl");
  });

  it("keeps display at ten characters", () => {
    renderAmount({ value: "1,284,703.", size: "display", testID: "amount" });
    expect(screen.getByTestId("amount").getAttribute("class")).toContain("text-display");
  });

  it("prefixes signs and colours only incoming amounts by default", () => {
    renderAmount({ value: "2,100", size: "row", sign: "in", testID: "in" });
    renderAmount({ value: "2,100", size: "row", sign: "out", testID: "out" });
    expect(screen.getByTestId("in").textContent).toBe("+2,100");
    expect(screen.getByTestId("in").getAttribute("class")).toContain("text-gain");
    expect(screen.getByTestId("out").textContent).toBe("−2,100");
    expect(screen.getByTestId("out").getAttribute("class")).toContain("text-ink");
  });

  it("lets tone override the sign colour", () => {
    renderAmount({ value: "2,100", size: "row", sign: "in", tone: "muted", testID: "amount" });
    expect(screen.getByTestId("amount").getAttribute("class")).toContain("text-muted");
  });

  it("mutes the unit with a muted amount", () => {
    renderAmount({ value: "2,100", unit: "sats", size: "row", tone: "muted", testID: "amount" });
    const unit = screen.getByTestId("amount").querySelector("span");
    expect(unit?.getAttribute("class")).toContain("text-muted");
    expect(unit?.getAttribute("class")).not.toContain("text-ink-secondary");
  });

  it("prefixes approximate amounts and renders the unit in a nested span", () => {
    renderAmount({
      value: "0.421812",
      unit: "ETH",
      size: "row",
      approximate: true,
      testID: "amount",
    });
    const amount = screen.getByTestId("amount");
    expect(amount.textContent).toBe("≈ 0.421812 ETH");
    const unit = amount.querySelector("span");
    expect(unit).not.toBeNull();
    expect(unit?.tagName).toBe("SPAN");
    expect(unit?.getAttribute("class")).toContain("text-ink-secondary");
    expect(amount.getAttribute("aria-label")).toBe("≈ 0.421812 ETH");
  });

  it("masks hidden amounts with four or two bullets", () => {
    renderAmount({
      value: "2,100",
      unit: "sats",
      size: "display",
      hidden: true,
      testID: "display",
    });
    renderAmount({ value: "2,100", unit: "sats", size: "inline", hidden: true, testID: "inline" });
    expect(screen.getByTestId("display").textContent).toBe("••••");
    expect(screen.getByTestId("display").getAttribute("class")).toContain("tracking-mask");
    expect(screen.getByTestId("display").getAttribute("aria-label")).toBe("Amount hidden");
    expect(screen.getByTestId("inline").textContent).toBe("••");
    expect(screen.getByTestId("inline").getAttribute("class")).not.toContain("tracking-mask");
  });

  it("renders prefix and fraction as de-emphasised nested segments", () => {
    renderAmount({
      value: "5,743",
      prefix: "$",
      fraction: ".99",
      size: "display",
      testID: "amount",
    });
    const amount = screen.getByTestId("amount");
    expect(amount.textContent).toBe("$5,743.99");
    const segments = amount.querySelectorAll("span");
    expect(segments).toHaveLength(2);
    expect(segments[0]?.textContent).toBe("$");
    expect(segments[1]?.textContent).toBe(".99");
    for (const segment of segments) {
      expect(segment.getAttribute("class")).toContain("text-2xl");
      expect(segment.getAttribute("class")).toContain("text-ink-secondary");
    }
    expect(amount.getAttribute("aria-label")).toBe("$5,743.99");
  });

  it("steps the size down using the prefix and fraction length", () => {
    renderAmount({
      value: "5,743",
      prefix: "$",
      fraction: ".99",
      size: "display",
      testID: "amount",
    });
    expect(screen.getByTestId("amount").getAttribute("class")).toContain("text-display");
    renderAmount({
      value: "1,284,703",
      prefix: "$",
      fraction: ".99",
      size: "display",
      testID: "large",
    });
    expect(screen.getByTestId("large").getAttribute("class")).toContain("text-4xl");
  });

  it("forces left-to-right direction", () => {
    renderAmount({ value: "2,100", size: "row", testID: "amount" });
    expect(screen.getByTestId("amount").getAttribute("dir")).toBe("ltr");
  });
});
