import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import type * as ReactModule from "react";
import type * as RNModule from "react-native";
import { Platform } from "react-native";

import { BlurTarget, BlurTargetProvider } from "./blur-target";
import { ProgressiveBlur } from "./progressive-blur";
import { Text } from "./text";

// jest-expo has no native modules for these surfaces; stub them so each branch is assertable.
jest.mock("expo-blur", () => {
  const { createElement } = jest.requireActual<typeof ReactModule>("react");
  const { View } = jest.requireActual<typeof RNModule>("react-native");
  return {
    BlurView: (props: Record<string, unknown>): ReactElement =>
      createElement(View, { ...props, testID: "blur-view" }),
    BlurTargetView: (props: Record<string, unknown>): ReactElement => createElement(View, props),
  };
});
jest.mock("expo-linear-gradient", () => {
  const { createElement } = jest.requireActual<typeof ReactModule>("react");
  const { View } = jest.requireActual<typeof RNModule>("react-native");
  return {
    LinearGradient: (props: Record<string, unknown>): ReactElement =>
      createElement(View, { ...props, testID: "linear-gradient" }),
  };
});
jest.mock("uniwind", () => ({
  useUniwind: () => ({ theme: "light" }),
  useResolveClassNames: () => ({ backgroundColor: "#ffffff" }),
  withUniwind: (component: unknown) => component,
}));

afterEach(() => {
  Platform.OS = "ios";
  jest.restoreAllMocks();
});

async function renderBlur(layers: number[], withTarget = false, solid = 0) {
  const blur = (
    <ProgressiveBlur
      height={100}
      layers={layers}
      tintColor="#ffffff"
      tintFrom={0.18}
      solid={solid}
      dark={false}
    />
  );
  return render(
    withTarget ? (
      <BlurTargetProvider>
        <BlurTarget className="flex-1">
          <Text>content</Text>
        </BlurTarget>
        {blur}
      </BlurTargetProvider>
    ) : (
      blur
    ),
  );
}

describe("ProgressiveBlur", () => {
  it("throws on Android 31+ without a BlurTarget — a missing provider is a wiring bug", async () => {
    Platform.OS = "android";
    jest.spyOn(Platform, "Version", "get").mockReturnValue(35);
    await expect(renderBlur([8])).rejects.toThrow(/BlurTargetProvider/);
  });

  it("renders one masked blur layer per entry in `layers`", async () => {
    await renderBlur([3, 6, 10, 16]);
    expect(screen.getAllByTestId("masked-view")).toHaveLength(4);
    expect(screen.getAllByTestId("blur-view").map((v) => v.props["intensity"])).toStrictEqual([
      3, 6, 10, 16,
    ]);
  });

  it("solid-then-fade mask stops walk down the band layer by layer", async () => {
    await renderBlur([1, 2, 3]);
    // Layer k is opaque to (N−k−1)/N of the height and fades out at (N−k)/N.
    const stops = screen
      .getAllByTestId("masked-view")
      .map(
        (v) =>
          ((v.props["maskElement"] as ReactElement).props as Record<string, unknown>)["locations"],
      );
    expect(stops).toStrictEqual([
      [0, 2 / 3, 1],
      [0, 1 / 3, 2 / 3],
      [0, 0, 1 / 3],
    ]);
  });

  it("keeps the solid span at full coverage before the taper", async () => {
    await renderBlur([1, 2, 3], false, 50);
    const stops = screen
      .getAllByTestId("masked-view")
      .map(
        (v) =>
          ((v.props["maskElement"] as ReactElement).props as Record<string, unknown>)["locations"],
      );
    const coverage = (portion: number): number => (50 + 50 * portion) / 100;
    expect(stops).toStrictEqual([
      [0, coverage(2 / 3), coverage(1)],
      [0, coverage(1 / 3), coverage(2 / 3)],
      [0, coverage(0), coverage(1 / 3)],
    ]);
  });

  it("uses the least-coloring material tint on iOS in light mode", async () => {
    await render(<ProgressiveBlur height={100} layers={[1]} dark={false} />);
    expect(screen.getAllByTestId("blur-view")[0]).toHaveProp("tint", "systemThinMaterialLight");
  });

  it("uses the dark material tint on iOS in dark mode", async () => {
    await render(<ProgressiveBlur height={100} layers={[1]} dark />);
    expect(screen.getAllByTestId("blur-view")[0]).toHaveProp("tint", "systemMaterialDark");
  });

  it("keeps the whole band untouchable on the plain RN wrapper", async () => {
    await renderBlur([1, 2]);
    expect(screen.getAllByTestId("masked-view")[0]?.parent).toHaveProp("pointerEvents", "none");
  });

  it("degrades to the glass gradient without blur on Android below 31", async () => {
    Platform.OS = "android";
    jest.spyOn(Platform, "Version", "get").mockReturnValue(30);
    await renderBlur([1, 2, 3], true);
    expect(screen.queryByTestId("masked-view")).toBeNull();
    expect(screen.queryByTestId("blur-view")).toBeNull();
    const gradient = screen.getByTestId("linear-gradient");
    expect(gradient.props["colors"]).toStrictEqual([
      "rgba(255,255,255,0.6)",
      "rgba(255,255,255,0)",
    ]);
  });
});
