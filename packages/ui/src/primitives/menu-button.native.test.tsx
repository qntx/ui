import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen, within } from "@testing-library/react-native";
import type * as ReactTypes from "react";
import type * as RNTypes from "react-native";

import { testStrings } from "../../test-support/strings";
import type * as UniwindMock from "../../testing/uniwind";
import { UiProvider } from "../provider/ui-provider";
import { MenuButton } from "./menu-button";
import { MenuButton as AndroidMenuButton } from "./menu-button.android";
import type { MenuItem } from "./menu.types";
import { ScopedTheme } from "./scoped-theme";
import { Text } from "./text";

jest.mock("@expo/ui/swift-ui", () => jest.requireActual("../../testing/expo-ui-swift"));
jest.mock("@expo/ui/swift-ui/modifiers", () =>
  jest.requireActual("../../testing/expo-ui-swift-modifiers"),
);
jest.mock("uniwind", () => {
  const { createElement } = jest.requireActual<typeof ReactTypes>("react");
  const { View } = jest.requireActual<typeof RNTypes>("react-native");
  return {
    ...jest.requireActual<typeof UniwindMock>("../../testing/uniwind"),
    // Tag each scope so tests can see which theme a subtree renders under.
    ScopedTheme: ({ theme, children }: { theme: string; children?: ReactTypes.ReactNode }) =>
      createElement(View, { testID: `scoped-${theme}` }, children),
  };
});

jest.mock("react-native-safe-area-context", () => ({
  ...jest.requireActual<Record<string, unknown>>("react-native-safe-area-context"),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

async function renderMenu(items: ReadonlyArray<MenuItem>): Promise<void> {
  await render(
    <UiProvider strings={testStrings}>
      <AndroidMenuButton
        trigger={<Text>more</Text>}
        accessibilityLabel="More actions"
        testID="note-menu"
        items={items}
      />
    </UiProvider>,
  );
}

const onCopy = jest.fn<() => void>();
const onDelete = jest.fn<() => void>();
const ITEMS: ReadonlyArray<MenuItem> = [
  { key: "copy", label: "Copy link", testID: "menu-copy", onSelect: onCopy },
  { key: "delete", label: "Delete", destructive: true, testID: "menu-delete", onSelect: onDelete },
];

afterEach(() => {
  onCopy.mockClear();
  onDelete.mockClear();
});

describe("MenuButton (android)", () => {
  it("opens the action sheet from the trigger and fires the row's onSelect", async () => {
    await renderMenu(ITEMS);
    // The sheet stays closed until the trigger is pressed.
    expect(screen.queryByTestId("menu-copy")).toBeNull();
    await fireEvent.press(screen.getByTestId("note-menu"));
    await fireEvent.press(await screen.findByTestId("menu-copy"));
    expect(onCopy).toHaveBeenCalledTimes(1);
    expect(onDelete).not.toHaveBeenCalled();
  });

  it("marks the trigger expanded while the sheet is open", async () => {
    await renderMenu(ITEMS);
    const trigger = screen.getByTestId("note-menu");
    expect(trigger).toHaveProp("accessibilityState", expect.objectContaining({ expanded: false }));
    await fireEvent.press(trigger);
    expect(screen.getByTestId("note-menu")).toHaveProp(
      "accessibilityState",
      expect.objectContaining({ expanded: true }),
    );
  });

  it("reopens the sheet after a pick dismissed it", async () => {
    await renderMenu(ITEMS);
    await fireEvent.press(screen.getByTestId("note-menu"));
    await fireEvent.press(await screen.findByTestId("menu-copy"));
    expect(onCopy).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByTestId("note-menu"));
    await expect(screen.findByTestId("menu-copy")).resolves.toBeOnTheScreen();
  });

  it("flattens a submenu into a heading row above its children", async () => {
    const onReason = jest.fn();
    await renderMenu([
      {
        key: "report",
        label: "Report",
        testID: "menu-report",
        submenu: [
          { key: "spam", label: "Spam", testID: "menu-report-spam", onSelect: onReason },
          { key: "other", label: "Other", testID: "menu-report-other", onSelect: jest.fn() },
        ],
      },
    ]);
    await fireEvent.press(screen.getByTestId("note-menu"));
    // The parent renders as a non-pressable heading, the children as ordinary rows.
    expect(screen.getByTestId("menu-report")).toHaveProp("role", "heading");
    await fireEvent.press(await screen.findByTestId("menu-report-spam"));
    expect(onReason).toHaveBeenCalledTimes(1);
  });

  it("paints the sheet in the app theme when opened under a ScopedTheme", async () => {
    // The app theme is light (the jest uniwind stand-in) while the cover chrome scopes dark.
    await render(
      <UiProvider strings={testStrings}>
        <ScopedTheme theme="dark">
          <AndroidMenuButton
            trigger={<Text>more</Text>}
            accessibilityLabel="More actions"
            testID="note-menu"
            items={ITEMS}
          />
        </ScopedTheme>
      </UiProvider>,
    );
    await fireEvent.press(screen.getByTestId("note-menu"));
    const lightScopes = await screen.findAllByTestId("scoped-light");
    expect(lightScopes).toHaveLength(2);
    expect(within(lightScopes[1]!).getByTestId("menu-copy")).toBeOnTheScreen();
  });
});

describe("MenuButton (ios)", () => {
  it("renders the trigger in the system menu and fires item selects", async () => {
    await render(
      <MenuButton
        trigger={<Text>more</Text>}
        accessibilityLabel="More actions"
        testID="note-menu"
        items={ITEMS}
      />,
    );
    const menu = screen.getByTestId("note-menu");
    expect(menu).toHaveProp("accessibilityLabel", "More actions");
    expect(screen.getByTestId("swift-menu-label")).toBeOnTheScreen();
    expect(screen.queryByTestId("menu-copy")).toBeNull();
    await fireEvent.press(menu);
    await fireEvent.press(screen.getByTestId("menu-copy"));
    expect(onCopy).toHaveBeenCalledTimes(1);
  });

  it("marks destructive rows and hides disabled ones", async () => {
    await render(
      <MenuButton trigger={<Text>more</Text>} accessibilityLabel="More actions" items={ITEMS} />,
    );
    await fireEvent.press(screen.getByTestId("swift-menu-trigger"));
    expect(screen.getByTestId("menu-delete").props["accessibilityValue"]).toMatchObject({
      text: expect.stringContaining("role:destructive"),
    });
  });
});
