import { describe, expect, it, jest } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import type * as ReactModule from "react";
import type * as RNModule from "react-native";
import { StyleSheet, View } from "react-native";

import { colors } from "@qntx/ui-tokens";

import { SoftEdgeBand } from "./soft-edge-band";

jest.mock("expo-linear-gradient", () => {
  const { createElement } = jest.requireActual<typeof ReactModule>("react");
  const { View: MockView } = jest.requireActual<typeof RNModule>("react-native");
  return {
    LinearGradient: (props: Record<string, unknown>): ReactElement =>
      createElement(MockView, { ...props, testID: "soft-edge-ramp" }),
  };
});

function children(): ReadonlyArray<ReactElement | undefined> {
  return screen.getByTestId("band").props["children"] as ReadonlyArray<ReactElement | undefined>;
}

describe("SoftEdgeBand (native)", () => {
  it("fills its parent and never takes touches", async () => {
    await render(<SoftEdgeBand edge="top" fade={16} testID="band" />);
    const band = screen.getByTestId("band");
    expect(band).toHaveProp("pointerEvents", "none");
    expect(band).toHaveStyle({ flex: 1 });
  });

  it("holds the opaque base on the top edge and fades toward the inside", async () => {
    await render(<SoftEdgeBand edge="top" fade={16} testID="band" />);
    const [before, solid, after] = children();
    expect(before).toBeUndefined();
    expect(solid!.type).toBe(View);
    const solidStyle = (solid!.props as { style?: Parameters<typeof StyleSheet.flatten>[0] }).style;
    expect(StyleSheet.flatten(solidStyle)).toMatchObject({ flex: 1 });
    expect(after!.type).not.toBe(View);
    const ramp = after!.props as {
      colors: ReadonlyArray<string>;
      style: Parameters<typeof StyleSheet.flatten>[0];
    };
    expect(ramp.colors[0]).toBe(colors.native.light["bg.canvas"]);
    expect(ramp.colors[1]).not.toBe(colors.native.light["bg.canvas"]);
    expect(StyleSheet.flatten(ramp.style)).toMatchObject({ height: 16 });
  });

  it("mirrors for the bottom edge — ramp first, opaque base last", async () => {
    await render(<SoftEdgeBand edge="bottom" fade={16} testID="band" />);
    const [before, solid, after] = children();
    expect(after).toBeUndefined();
    expect(solid!.type).toBe(View);
    const ramp = before!.props as { colors: ReadonlyArray<string> };
    expect(ramp.colors[0]).not.toBe(colors.native.light["bg.canvas"]);
    expect(ramp.colors[1]).toBe(colors.native.light["bg.canvas"]);
  });
});
