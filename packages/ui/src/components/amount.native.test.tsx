import { describe, expect, it, jest } from "@jest/globals";
import { cleanup, render, screen } from "@testing-library/react-native";

import { fontScale } from "@qntx/ui-tokens";

import { UiProvider } from "../provider/ui-provider";
import { Amount } from "./amount";
import type { AmountProps } from "./amount";

jest.mock("uniwind", () => jest.requireActual("../../testing/uniwind"));

async function renderAmount(props: AmountProps): Promise<void> {
  await render(
    <UiProvider>
      <Amount {...props} />
    </UiProvider>,
  );
}

describe("Amount (native)", () => {
  it.each([
    ["hero", "text-hero", 1.4],
    ["display", "text-display", fontScale.chrome],
  ] as const)("applies the %s size and font-scale cap", async (size, textClass, cap) => {
    await cleanup();
    await renderAmount({ value: "2,100", unit: "sats", size, testID: "amount" });
    const amount = screen.getByTestId("amount");
    expect(amount).toHaveProp("className", expect.stringContaining(textClass));
    expect(amount).toHaveProp("maxFontSizeMultiplier", cap);
  });

  it("steps display down to 4xl beyond ten characters", async () => {
    await renderAmount({ value: "1,284,703,261.58", size: "display", testID: "amount" });
    expect(screen.getByTestId("amount")).toHaveProp(
      "className",
      expect.stringContaining("text-4xl"),
    );
  });

  it.each([
    ["999999999", "text-hero"],
    ["1000000000", "text-display"],
    ["100000000000", "text-display"],
    ["1000000000000", "text-4xl"],
  ])("uses the hero step class for %s characters", async (value, expected) => {
    await cleanup();
    await renderAmount({ value, size: "hero", testID: "amount" });
    expect(screen.getByTestId("amount")).toHaveProp("className", expect.stringContaining(expected));
  });

  it("keeps every size on one shrink-to-fit line", async () => {
    await renderAmount({ value: "2,100", size: "display", testID: "amount" });
    expect(screen.getByTestId("amount")).toHaveProp("numberOfLines", 1);
    expect(screen.getByTestId("amount")).toHaveProp("adjustsFontSizeToFit", true);
    expect(screen.getByTestId("amount")).toHaveProp("minimumFontScale", 0.5);
    await cleanup();
    await renderAmount({ value: "1,000,000,000.123456", size: "row", testID: "amount" });
    expect(screen.getByTestId("amount")).toHaveProp("numberOfLines", 1);
    expect(screen.getByTestId("amount")).toHaveProp("adjustsFontSizeToFit", true);
  });

  it("prefixes signs and colours incoming amounts", async () => {
    await renderAmount({ value: "2,100", size: "row", sign: "in", testID: "amount" });
    const amount = screen.getByTestId("amount");
    expect(amount).toHaveTextContent("+2,100");
    expect(amount).toHaveProp("className", expect.stringContaining("text-gain"));
  });

  it("uses U+2212 for outgoing amounts", async () => {
    await renderAmount({ value: "2,100", size: "row", sign: "out", testID: "amount" });
    expect(screen.getByTestId("amount")).toHaveTextContent("−2,100");
  });

  it("lets tone override the sign colour", async () => {
    await renderAmount({ value: "2,100", size: "row", sign: "in", tone: "loss", testID: "amount" });
    expect(screen.getByTestId("amount")).toHaveProp(
      "className",
      expect.stringContaining("text-loss"),
    );
  });

  it("mutes the unit with a muted amount", async () => {
    await renderAmount({
      value: "2,100",
      unit: "sats",
      size: "row",
      tone: "muted",
      testID: "amount",
    });
    const unit = screen.getByText(" sats");
    expect(unit).toHaveProp("className", expect.stringContaining("text-muted"));
    expect(unit).toHaveProp("className", expect.not.stringContaining("text-ink-secondary"));
  });

  it("renders approximate values and nested units", async () => {
    await renderAmount({
      value: "0.421812",
      unit: "ETH",
      size: "row",
      approximate: true,
      testID: "amount",
    });
    expect(screen.getByTestId("amount")).toHaveTextContent("≈ 0.421812 ETH");
    expect(screen.getByText(" ETH")).toHaveProp(
      "className",
      expect.stringContaining("text-ink-secondary"),
    );
  });

  it("masks hidden amounts and labels them", async () => {
    await renderAmount({
      value: "2,100",
      unit: "sats",
      size: "hero",
      hidden: true,
      testID: "amount",
    });
    const amount = screen.getByTestId("amount");
    expect(amount).toHaveTextContent("••••");
    expect(amount).toHaveProp("accessibilityLabel", "Amount hidden");
    expect(amount).toHaveProp("className", expect.stringContaining("tracking-mask"));
  });

  it("uses two bullets inline", async () => {
    await renderAmount({
      value: "2,100",
      unit: "sats",
      size: "inline",
      hidden: true,
      testID: "amount",
    });
    expect(screen.getByTestId("amount")).toHaveTextContent("••");
  });

  it("renders prefix and fraction as de-emphasised nested segments", async () => {
    await renderAmount({
      value: "5,743",
      prefix: "$",
      fraction: ".99",
      size: "display",
      testID: "amount",
    });
    const amount = screen.getByTestId("amount");
    expect(amount).toHaveTextContent("$5,743.99");
    expect(amount).toHaveProp("accessibilityLabel", "$5,743.99");
    expect(screen.getByText("$")).toHaveProp(
      "className",
      expect.stringContaining("text-ink-secondary"),
    );
    expect(screen.getByText(".99")).toHaveProp(
      "className",
      expect.stringContaining("text-ink-secondary"),
    );
  });

  it("forces left-to-right writing direction", async () => {
    await renderAmount({ value: "2,100", size: "row", testID: "amount" });
    expect(screen.getByTestId("amount").props).toMatchObject({
      style: { writingDirection: "ltr" },
    });
  });
});
