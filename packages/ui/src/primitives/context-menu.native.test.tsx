import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { testStrings } from "../../test-support/strings";
import { UiProvider } from "../provider/ui-provider";
import { ContextMenu } from "./context-menu";
import { ContextMenu as AndroidContextMenu } from "./context-menu.android";
import { Text } from "./text";

jest.mock("@expo/ui/swift-ui", () => jest.requireActual("../../testing/expo-ui-swift"));
jest.mock("@expo/ui/swift-ui/modifiers", () =>
  jest.requireActual("../../testing/expo-ui-swift-modifiers"),
);
jest.mock("react-native-safe-area-context", () => {
  const { default: mock } = jest.requireActual<{ default: object }>(
    "react-native-safe-area-context/jest/mock",
  );
  return mock;
});

beforeEach(() => {
  for (const item of ITEMS) {
    (item.onSelect as ReturnType<typeof jest.fn>).mockClear();
  }
});

const ITEMS = [
  { key: "copy", label: "Copy handle", icon: "copy" as const, onSelect: jest.fn() },
  { key: "share", label: "Share profile", icon: "share" as const, onSelect: jest.fn() },
];

describe("ContextMenu (ios)", () => {
  it("hosts the content in the system menu trigger and forwards taps", async () => {
    const onPress = jest.fn();
    await render(
      <ContextMenu feedback="control" accessibilityLabel="Identity" items={ITEMS} onPress={onPress}>
        <Text>dev@example.test</Text>
      </ContextMenu>,
    );
    expect(screen.getByTestId("swift-context-menu")).toBeOnTheScreen();
    expect(screen.getByTestId("rn-host-view")).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText("Identity"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("maps items to swift rows with role and system image, hiding disabled ones", async () => {
    await render(
      <ContextMenu
        feedback="control"
        accessibilityLabel="Identity"
        items={[
          ...ITEMS,
          { key: "del", label: "Delete", destructive: true, onSelect: jest.fn() },
          { key: "gone", label: "Hidden", disabled: true, onSelect: jest.fn() },
        ]}
      >
        <Text>dev@example.test</Text>
      </ContextMenu>,
    );
    expect(screen.queryByTestId("ios-item-Copy handle")).toBeNull();
    await fireEvent(screen.getByLabelText("Identity"), "longPress", {
      nativeEvent: { pageX: 10, pageY: 10 },
    });
    const copy = screen.getByTestId("ios-item-Copy handle");
    expect(copy.props["accessibilityValue"]).toMatchObject({
      text: "role:default symbol:doc.on.doc",
    });
    const del = screen.getByTestId("ios-item-Delete");
    expect(del.props["accessibilityValue"]).toMatchObject({
      text: expect.stringContaining("role:destructive"),
    });
    expect(screen.queryByTestId("ios-item-Hidden")).toBeNull();
    await fireEvent.press(copy);
    expect(ITEMS[0]?.onSelect).toHaveBeenCalledTimes(1);
  });

  it("maps selected items to a checked toggle and nests submenus one level", async () => {
    const onChild = jest.fn();
    await render(
      <ContextMenu
        feedback="control"
        accessibilityLabel="More"
        items={[
          { key: "pick", label: "Pick me", selected: true, onSelect: jest.fn() },
          {
            key: "report",
            label: "Report",
            submenu: [{ key: "spam", label: "Spam", onSelect: onChild }],
          },
        ]}
      >
        <Text>dev@example.test</Text>
      </ContextMenu>,
    );
    await fireEvent(screen.getByLabelText("More"), "longPress", {
      nativeEvent: { pageX: 10, pageY: 10 },
    });
    expect(screen.getByTestId("ios-item-Pick me").props["accessibilityValue"]).toMatchObject({
      text: "toggle:on",
    });
    expect(screen.getByTestId("swift-menu")).toBeOnTheScreen();
    expect(screen.queryByTestId("ios-item-Spam")).toBeNull();
    await fireEvent.press(screen.getByTestId("swift-menu-trigger"));
    await fireEvent.press(screen.getByTestId("ios-item-Spam"));
    expect(onChild).toHaveBeenCalledTimes(1);
  });
});

describe("ContextMenu (android)", () => {
  it("opens the bottom sheet on long-press and fires the item", async () => {
    await render(
      <UiProvider strings={testStrings}>
        <AndroidContextMenu feedback="control" accessibilityLabel="Identity" items={ITEMS}>
          <Text>dev@example.test</Text>
        </AndroidContextMenu>
      </UiProvider>,
    );
    const trigger = screen.getByLabelText("Identity");
    await fireEvent(trigger, "longPress", { nativeEvent: { pageX: 10, pageY: 10 } });
    const item = await screen.findByText("Copy handle");
    await fireEvent.press(item);
    expect(ITEMS[0]?.onSelect).toHaveBeenCalledTimes(1);
  });

  it("forwards taps on the content to onPress without opening the sheet", async () => {
    const onPress = jest.fn();
    await render(
      <UiProvider strings={testStrings}>
        <AndroidContextMenu
          feedback="control"
          accessibilityLabel="Identity"
          items={ITEMS}
          onPress={onPress}
        >
          <Text>dev@example.test</Text>
        </AndroidContextMenu>
      </UiProvider>,
    );
    await fireEvent.press(screen.getByLabelText("Identity"));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Copy handle")).toBeNull();
  });

  it("flattens a sheet submenu into a heading row above its children", async () => {
    const onChild = jest.fn();
    await render(
      <UiProvider strings={testStrings}>
        <AndroidContextMenu
          feedback="control"
          accessibilityLabel="More"
          items={[
            { key: "share", label: "Share", onSelect: jest.fn() },
            {
              key: "report",
              label: "Report",
              testID: "menu-report",
              submenu: [{ key: "spam", label: "Spam", onSelect: onChild }],
            },
          ]}
        >
          <Text>dev@example.test</Text>
        </AndroidContextMenu>
      </UiProvider>,
    );
    await fireEvent(screen.getByLabelText("More"), "longPress", {
      nativeEvent: { pageX: 10, pageY: 10 },
    });
    const heading = await screen.findByTestId("menu-report");
    expect(heading.props["role"]).toBe("heading");
    await fireEvent.press(screen.getByText("Spam"));
    expect(onChild).toHaveBeenCalledTimes(1);
  });
});
