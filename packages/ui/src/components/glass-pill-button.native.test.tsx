import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import type * as ReactModule from "react";
import type * as RNModule from "react-native";
import { Platform } from "react-native";

import { fontScale, sizes, typography } from "@qntx/ui-tokens";

import { GlassPillButton } from "./glass-pill-button";

let mockLiquidGlass = false;

/** How many edges each vertical padding class pads. */
const PADDED_EDGES = { py: 2, pt: 1, pb: 1 } as const;

jest.mock("expo-glass-effect", () => {
  const { createElement } = jest.requireActual<typeof ReactModule>("react");
  const { View } = jest.requireActual<typeof RNModule>("react-native");
  return {
    GlassView: (props: Record<string, unknown>): ReactElement =>
      createElement(View, { ...props, testID: "glass-view" }),
    isLiquidGlassAvailable: () => mockLiquidGlass,
  };
});

jest.mock("@expo/ui/swift-ui", () => jest.requireActual("../../testing/expo-ui-swift"));
jest.mock("@expo/ui/swift-ui/modifiers", () =>
  jest.requireActual("../../testing/expo-ui-swift-modifiers"),
);
jest.mock("uniwind", () => jest.requireActual("../../testing/uniwind"));

describe("GlassPillButton (native)", () => {
  beforeEach(() => {
    mockLiquidGlass = false;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("renders label and glyph inside interactive glass on iOS 26", async () => {
    mockLiquidGlass = true;
    const onPress = jest.fn<() => void>();
    await render(<GlassPillButton label="Back" icon="back" testID="pill" onPress={onPress} />);
    const pill = screen.getByTestId("pill");
    expect(pill.props["accessibilityRole"]).toBe("button");
    expect(pill.props["accessibilityLabel"]).toBe("Back");
    expect(pill).toContainElement(screen.getByText("Back"));
    expect(screen.getByTestId("rn-host-view")).toBeOnTheScreen();
    await fireEvent.press(pill);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("does not fire the glass tap gesture when disabled", async () => {
    mockLiquidGlass = true;
    const onPress = jest.fn<() => void>();
    await render(<GlassPillButton label="Back" disabled testID="pill" onPress={onPress} />);
    const pill = screen.getByTestId("pill");
    expect(pill.props["accessibilityState"]).toMatchObject({ disabled: true });
    await fireEvent.press(pill);
    expect(onPress).not.toHaveBeenCalled();
  });

  it("draws the pill without Liquid Glass", async () => {
    const onPress = jest.fn<() => void>();
    await render(<GlassPillButton label="Back" icon="back" testID="pill" onPress={onPress} />);
    expect(screen.queryByTestId("glass-view")).toBeNull();
    await fireEvent.press(screen.getByTestId("pill"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("renders a label-only capsule when the icon is omitted", async () => {
    mockLiquidGlass = true;
    await render(<GlassPillButton label="Edit" testID="pill" onPress={() => undefined} />);
    expect(screen.getByTestId("pill")).toContainElement(screen.getByText("Edit"));
  });

  it("prefers the explicit accessibility label over the caption", async () => {
    mockLiquidGlass = true;
    await render(
      <GlassPillButton
        label="4"
        icon="back"
        accessibilityLabel="Back, 4 unread"
        testID="pill"
        onPress={() => undefined}
      />,
    );
    expect(screen.getByLabelText("Back, 4 unread")).toBeOnTheScreen();
  });

  it("draws a label-only pill without Liquid Glass", async () => {
    await render(<GlassPillButton label="Edit" testID="pill" onPress={() => undefined} />);
    expect(screen.getByText("Edit")).toBeOnTheScreen();
    expect(screen.getByLabelText("Edit")).toBeOnTheScreen();
  });

  it("keeps the label's line box inside the 44pt bar at the largest text size", async () => {
    await render(
      <GlassPillButton label="Follow" icon="plus" testID="pill" onPress={() => undefined} />,
    );
    const pillClass = screen.getByTestId("pill").props["className"] as string;
    const verticalPadding = [...pillClass.matchAll(/(?:^|\s)(py|pt|pb)-(\d+(?:\.\d+)?)/g)].reduce(
      (sum, [, side, steps]) =>
        sum + Number(steps) * 4 * PADDED_EDGES[side as keyof typeof PADDED_EDGES],
      0,
    );

    const label = screen.getByText("Follow");
    expect(label.props["className"] as string).toContain("text-body");
    const cap = label.props["maxFontSizeMultiplier"] as number | undefined;
    expect(cap).toBeDefined();
    expect(cap!).toBeLessThanOrEqual(fontScale.chrome);
    expect(label.props["numberOfLines"]).toBe(1);
    expect(verticalPadding + typography.body.lineHeight * cap!).toBeLessThanOrEqual(
      sizes.nativeHeader,
    );
  });

  it("draws the pill on Android", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    mockLiquidGlass = true;
    await render(
      <GlassPillButton label="Back" icon="back" testID="pill" onPress={() => undefined} />,
    );
    expect(screen.queryByTestId("glass-view")).toBeNull();
  });
});
