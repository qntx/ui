import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { cleanup, fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import type * as ReactModule from "react";
import type * as RNModule from "react-native";
import { Platform } from "react-native";

import { testStrings } from "../../test-support/strings";
import { Text } from "../primitives/text";
import { View } from "../primitives/view";
import { UiProvider } from "../provider/ui-provider";
import { IconButton } from "./icon-button";
import { TopBarScreen } from "./top-bar";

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

async function renderBar(ui: ReactElement): Promise<void> {
  await render(<UiProvider strings={testStrings}>{ui}</UiProvider>);
}

afterEach(async () => {
  Platform.OS = "ios";
  jest.restoreAllMocks();
  await cleanup();
});

describe("TopBarScreen (native)", () => {
  it("renders the title, back button and trailing controls", async () => {
    const onBack = jest.fn();
    const onMore = jest.fn();
    await renderBar(
      <TopBarScreen
        title="Post"
        subtitle="1,234 posts"
        onBack={onBack}
        trailing={<IconButton icon="more" accessibilityLabel="More" onPress={onMore} />}
      >
        <View className="flex-1" />
      </TopBarScreen>,
    );
    expect(screen.getByRole("header", { name: "Post" })).toBeOnTheScreen();
    expect(screen.getByText("1,234 posts")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("header-back"));
    expect(onBack).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByRole("button", { name: "More" }));
    expect(onMore).toHaveBeenCalledTimes(1);
  });

  it("draws the progressive material layers on iOS", async () => {
    await renderBar(
      <TopBarScreen title="Post">
        <View className="flex-1" />
      </TopBarScreen>,
    );
    expect(screen.getAllByTestId("masked-view")).toHaveLength(4);
    expect(screen.getAllByTestId("blur-view")).toHaveLength(4);
  });

  it("draws the two-layer Dimezis material on Android 31+", async () => {
    Platform.OS = "android";
    jest.spyOn(Platform, "Version", "get").mockReturnValue(35);
    await renderBar(
      <TopBarScreen title="Post">
        <View className="flex-1" />
      </TopBarScreen>,
    );
    expect(screen.getAllByTestId("masked-view")).toHaveLength(2);
    for (const blur of screen.getAllByTestId("blur-view")) {
      expect(blur).toHaveProp("blurMethod", "dimezisBlurView");
    }
  });

  it("keeps the row span solid before the taper when an accessory is present", async () => {
    await renderBar(
      <TopBarScreen title="Profile" accessory={<Text>Tabs</Text>}>
        <View className="flex-1" />
      </TopBarScreen>,
    );
    const [maskView] = screen.getAllByTestId("masked-view");
    const { locations } = (maskView!.props["maskElement"] as ReactElement).props as {
      locations?: number[];
    };
    // Zero mocked safe-area top + the 44pt row; the unmeasured accessory plus tail is 16pt.
    expect(locations?.[1]).toBeCloseTo((44 + 16 * 0.75) / 60);
  });
});
