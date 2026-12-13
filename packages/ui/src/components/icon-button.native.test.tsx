import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import type * as ReactModule from "react";
import type * as RNModule from "react-native";
import { Platform } from "react-native";

import { IconButton, IconButtonFace } from "./icon-button";

let mockLiquidGlass = false;

// jest-expo has no ExpoGlassEffect native module; stub both surfaces so each render path is visible.
jest.mock("expo-glass-effect", () => {
  const { createElement } = jest.requireActual<typeof ReactModule>("react");
  const { View } = jest.requireActual<typeof RNModule>("react-native");
  return {
    GlassView: (props: Record<string, unknown>): ReactElement =>
      createElement(View, { ...props, testID: "glass-view" }),
    isLiquidGlassAvailable: () => mockLiquidGlass,
  };
});

jest.mock("expo-blur", () => {
  const { createElement } = jest.requireActual<typeof ReactModule>("react");
  const { View } = jest.requireActual<typeof RNModule>("react-native");
  return {
    BlurView: (props: Record<string, unknown>): ReactElement =>
      createElement(View, { ...props, testID: "blur-view" }),
  };
});

describe("IconButton (native)", () => {
  beforeEach(() => {
    mockLiquidGlass = false;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("fires onPress and exposes its label", async () => {
    const onPress = jest.fn<() => void>();
    await render(
      <IconButton icon="share" accessibilityLabel="Share" onPress={onPress} testID="share" />,
    );
    await fireEvent.press(screen.getByTestId("share"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("blocks presses when disabled", async () => {
    const onPress = jest.fn<() => void>();
    await render(
      <IconButton
        icon="share"
        accessibilityLabel="Share"
        disabled
        onPress={onPress}
        testID="share"
      />,
    );
    const button = screen.getByTestId("share");
    expect(button.props["accessibilityState"]).toMatchObject({ disabled: true });
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it("stays pressable when accessibilityDisabled", async () => {
    const onPress = jest.fn<() => void>();
    await render(
      <IconButton
        icon="emoji"
        accessibilityLabel="Emoji"
        accessibilityDisabled
        onPress={onPress}
        testID="emoji"
      />,
    );
    const button = screen.getByTestId("emoji");
    expect(button.props["accessibilityState"]).toMatchObject({ disabled: true });
    expect(button.props["className"]).toContain("opacity-40");
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("grows the small sizes' hit area with hitSlop", async () => {
    await render(
      <IconButton
        icon="close"
        size="sm"
        accessibilityLabel="Close"
        onPress={jest.fn()}
        testID="close"
      />,
    );
    expect(screen.getByTestId("close").props["hitSlop"]).toBe(8);
  });

  it("puts the drawn glyph inside the interactive glass on iOS 26", async () => {
    mockLiquidGlass = true;
    const onPress = jest.fn<() => void>();
    await render(
      <IconButton
        icon="close"
        variant="glass"
        accessibilityLabel="Close"
        onPress={onPress}
        testID="glass-btn"
      />,
    );
    const glassButton = screen.getByTestId("glass-btn");
    const glyph = screen.getByTestId("glass-btn-glyph");
    expect(glassButton.props["accessibilityRole"]).toBe("button");
    expect(glassButton.props["accessibilityLabel"]).toBe("Close");
    expect(glyph.props["pointerEvents"]).toBe("none");
    expect(screen.getByTestId("rn-host-view")).toContainElement(glyph);
    expect(glassButton).toContainElement(screen.getByTestId("rn-host-view"));
    await fireEvent.press(glassButton);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("does not fire the glass tap gesture when disabled", async () => {
    mockLiquidGlass = true;
    const onPress = jest.fn<() => void>();
    await render(
      <IconButton
        icon="close"
        variant="glass"
        accessibilityLabel="Close"
        disabled
        onPress={onPress}
        testID="glass-btn"
      />,
    );
    const glassButton = screen.getByTestId("glass-btn");
    expect(glassButton.props["accessibilityState"]).toMatchObject({ disabled: true });
    await fireEvent.press(glassButton);
    expect(onPress).not.toHaveBeenCalled();
  });

  it("keeps the glass face press-free on iOS 26", async () => {
    mockLiquidGlass = true;
    await render(<IconButtonFace icon="menu" variant="glass" testID="face" />);
    expect(screen.getByTestId("swift-hstack")).toBeOnTheScreen();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("renders the drawn glass surface off iOS 26", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    jest.spyOn(Platform, "Version", "get").mockReturnValue(35);
    const onPress = jest.fn<() => void>();
    await render(
      <IconButton
        icon="close"
        variant="glass"
        accessibilityLabel="Close"
        onPress={onPress}
        testID="glass-btn"
      />,
    );
    expect(screen.queryByTestId("swift-spacer")).toBeNull();
    await fireEvent.press(screen.getByTestId("glass-btn"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("renders the face without a pressable", async () => {
    await render(<IconButtonFace icon="more" testID="face" />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByTestId("face")).toBeOnTheScreen();
  });

  it("exposes the toggle state through checked", async () => {
    const onPress = jest.fn<() => void>();
    await render(
      <IconButton
        icon="bookmarks"
        variant="scrim"
        accessibilityLabel="Bookmark"
        checked
        onPress={onPress}
        testID="bookmark"
      />,
    );
    expect(screen.getByTestId("bookmark").props["accessibilityState"]).toMatchObject({
      checked: true,
    });
  });

  it("wraps the pressable around the shared face", async () => {
    await render(
      <IconButton
        icon="like"
        variant="tonal"
        accessibilityLabel="Like"
        onPress={jest.fn()}
        testID="like"
      />,
    );
    const button = screen.getByTestId("like");
    const face = screen.getByTestId("like-face");
    expect(button).toContainElement(face);
  });
});
