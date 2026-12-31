import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { testStrings } from "../../test-support/strings";
import { UiProvider } from "../provider/ui-provider";
import { ActionSheet } from "./action-sheet";
import type { MenuItem } from "./menu.types";
import { Text } from "./text";
import { View } from "./view";

async function renderSheet(
  open: boolean,
  items: ReadonlyArray<MenuItem>,
  onOpenChange = jest.fn(),
) {
  return render(
    <UiProvider strings={testStrings}>
      <ActionSheet open={open} onOpenChange={onOpenChange} title="Actions" items={items} />
    </UiProvider>,
  );
}

const ITEMS: MenuItem[] = [
  { key: "reply", label: "Reply", icon: "reply", testID: "act-reply", onSelect: jest.fn() },
  {
    key: "delete",
    label: "Delete",
    destructive: true,
    testID: "act-delete",
    onSelect: jest.fn(),
  },
];

describe("ActionSheet (native)", () => {
  it("renders the action rows when open", async () => {
    await renderSheet(true, ITEMS);
    expect(screen.getByTestId("act-reply")).toBeOnTheScreen();
    expect(screen.getByText("Reply")).toBeOnTheScreen();
    expect(screen.getByText("Delete")).toBeOnTheScreen();
  });

  it("renders nothing while closed", async () => {
    await renderSheet(false, ITEMS);
    expect(screen.queryByText("Reply")).toBeNull();
  });

  it("closes and runs the action when a row is pressed", async () => {
    const onOpenChange = jest.fn();
    const onSelect = jest.fn();
    const items: MenuItem[] = [{ key: "reply", label: "Reply", testID: "act-reply", onSelect }];
    await renderSheet(true, items, onOpenChange);
    await fireEvent.press(screen.getByTestId("act-reply"));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it("exposes menuitem roles and labels to assistive tech", async () => {
    const items: MenuItem[] = [
      { key: "one", label: "First", testID: "act-one", onSelect: jest.fn() },
      { key: "two", label: "Second", testID: "act-two", onSelect: jest.fn(), selected: true },
      {
        key: "three",
        label: "Third",
        subtitle: "With detail",
        testID: "act-three",
        onSelect: jest.fn(),
      },
    ];
    await renderSheet(true, items);
    // Native collapses menuitemradio to the menuitem accessibility role and reports the
    // selected flag through accessibilityState.checked. The accessible name derives from the
    // row content, so a subtitle joins the label in the name assistive tech announces.
    expect(screen.getByTestId("act-one")).toHaveProp("accessibilityRole", "menuitem");
    expect(screen.getByTestId("act-two")).toHaveProp("accessibilityRole", "menuitem");
    expect(screen.getByTestId("act-two")).toHaveProp("accessibilityState", {
      disabled: false,
      selected: undefined,
      checked: true,
      expanded: undefined,
    });
    expect(screen.getByRole("menuitem", { name: "First" })).toBeOnTheScreen();
    expect(screen.getByRole("menuitem", { name: "Third With detail" })).toBeOnTheScreen();
  });

  it("flattens a submenu into a heading above its children", async () => {
    const items: MenuItem[] = [
      {
        key: "share",
        label: "Share",
        testID: "act-share",
        submenu: [{ key: "link", label: "Copy link", testID: "act-link", onSelect: jest.fn() }],
      },
    ];
    await renderSheet(true, items);
    expect(screen.getByTestId("act-share")).toBeOnTheScreen();
    expect(screen.getByRole("heading", { name: "Share" })).toBeOnTheScreen();
    expect(screen.getByRole("menuitem", { name: "Copy link" })).toBeOnTheScreen();
  });

  it("renders the custom header above the rows", async () => {
    await render(
      <UiProvider strings={testStrings}>
        <ActionSheet
          open
          onOpenChange={() => undefined}
          title="Actions"
          items={ITEMS}
          header={
            <View testID="sheet-header">
              <Text>Shared note</Text>
            </View>
          }
        />
      </UiProvider>,
    );
    expect(screen.getByTestId("sheet-header")).toBeOnTheScreen();
    expect(screen.getByText("Shared note")).toBeOnTheScreen();
    expect(screen.getByText("Reply")).toBeOnTheScreen();
    expect(screen.getByTestId("action-sheet-cancel")).toBeOnTheScreen();
  });

  it("closes when Cancel is pressed", async () => {
    const onOpenChange = jest.fn();
    await renderSheet(true, ITEMS, onOpenChange);
    await fireEvent.press(screen.getByTestId("action-sheet-cancel"));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
