import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import type * as ReactModule from "react";
import type * as RNModule from "react-native";
import { I18nManager } from "react-native";

import { colors } from "@qntx/ui-tokens";

import { EdgeFade } from "./edge-fade";

jest.mock("expo-linear-gradient", () => {
  const { createElement } = jest.requireActual<typeof ReactModule>("react");
  const { View } = jest.requireActual<typeof RNModule>("react-native");
  return {
    LinearGradient: (props: Record<string, unknown>): ReactElement => createElement(View, props),
  };
});

afterEach(() => {
  I18nManager.isRTL = false;
});

describe("EdgeFade (native)", () => {
  it("pins the trailing edge to the right in LTR, fading from clear to base", async () => {
    await render(<EdgeFade edge="end" testID="fade" />);
    const fade = screen.getByTestId("fade");
    expect(fade).toHaveStyle({ right: 0, width: 24 });
    expect(fade.props["colors"][1]).toBe(colors.native.light["bg.canvas"]);
    expect(fade.props["colors"][0]).not.toBe(colors.native.light["bg.canvas"]);
  });

  it("mirrors the trailing edge to the left in RTL", async () => {
    I18nManager.isRTL = true;
    await render(<EdgeFade edge="end" testID="fade" />);
    const fade = screen.getByTestId("fade");
    expect(fade).toHaveStyle({ left: 0 });
    expect(fade.props["colors"][0]).toBe(colors.native.light["bg.canvas"]);
  });

  it.each(["start", "end"] as const)(
    "runs the %s fade horizontally across the edge",
    async (edge) => {
      await render(<EdgeFade edge={edge} testID="fade" />);
      const fade = screen.getByTestId("fade");
      expect(fade.props["start"]).toStrictEqual({ x: 0, y: 0.5 });
      expect(fade.props["end"]).toStrictEqual({ x: 1, y: 0.5 });
    },
  );

  it("pins the leading edge to the left in LTR", async () => {
    await render(<EdgeFade edge="start" testID="fade" />);
    const fade = screen.getByTestId("fade");
    expect(fade).toHaveStyle({ left: 0 });
    expect(fade.props["colors"][0]).toBe(colors.native.light["bg.canvas"]);
  });
});
