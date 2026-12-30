import { describe, expect, it, jest } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import type { ReactElement, ReactNode } from "react";
import { ScrollView as RNScrollView, StyleSheet } from "react-native";

import type * as UniwindMock from "../../testing/uniwind";
import { ScrollDefaultsContext } from "../scroll/scroll-context";
import { ScrollInset } from "../scroll/scroll-inset";
import { createScrollToTopController } from "../scroll/scroll-to-top";
import { ScrollToTopScope } from "../scroll/scroll-to-top-scope";
import { List } from "./list";
import { ScrollView } from "./scroll-view";
import { Text } from "./text";

jest.mock("uniwind", () => ({
  ...jest.requireActual<typeof UniwindMock>("../../testing/uniwind"),
  useResolveClassNames: (name: string) => {
    switch (name) {
      case "pb-1":
        return { paddingBottom: 4 };
      case "py-16":
        return { paddingVertical: 64 };
      case "p-2":
        return { padding: 8 };
      case "pad-relative":
        return { paddingBottom: "10%" };
      default:
        return {};
    }
  },
}));

function padding(id: string): number {
  const style = StyleSheet.flatten(screen.getByTestId(id).props["contentContainerStyle"]);
  return style.paddingBottom ?? style.paddingVertical ?? style.padding;
}

function TopBarHarness({ children }: { readonly children: ReactNode }): ReactElement {
  return (
    <ScrollDefaultsContext value={{ contentPaddingTop: 123 }}>{children}</ScrollDefaultsContext>
  );
}

describe("ScrollView (native)", () => {
  it("only the outer vertical host pays", async () => {
    for (const bottom of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
      await expect(
        render(
          <ScrollInset bottom={bottom}>
            <ScrollView />
          </ScrollInset>,
        ),
      ).rejects.toThrow(new RangeError("Invalid scroll inset"));
    }
    const view = await render(
      <ScrollInset bottom={80}>
        <ScrollInset bottom={36}>
          <ScrollView testID="outer">
            <ScrollView testID="inner" />
          </ScrollView>
          <ScrollView testID="strip" horizontal />
          <ScrollView testID="form" keyboardAware />
        </ScrollInset>
      </ScrollInset>,
    );
    for (const id of ["outer", "form"]) {
      expect(screen.getByTestId(id)).toHaveProp("contentContainerStyle", { paddingBottom: 36 });
    }
    for (const id of ["inner", "strip"]) {
      expect(screen.getByTestId(id).props["contentContainerStyle"]).toBeUndefined();
    }
    for (const [contentClassName, spacing] of [
      ["pb-1", 4],
      ["py-16", 64],
      ["p-2", 8],
    ] as const) {
      for (const bottom of [0, 36, 0]) {
        await view.rerender(
          <ScrollInset bottom={bottom}>
            <ScrollView testID="outer" contentClassName={contentClassName}>
              <ScrollView testID="inner" contentClassName={contentClassName} />
            </ScrollView>
            <ScrollView testID="strip" horizontal contentClassName={contentClassName} />
            <ScrollView testID="form" keyboardAware contentClassName={contentClassName} />
          </ScrollInset>,
        );
        expect(padding("outer")).toBe(spacing + bottom);
        expect(padding("form")).toBe(spacing + bottom);
        expect(padding("inner")).toBe(spacing);
        expect(padding("strip")).toBe(spacing);
      }
    }
  });

  it("leaves percentage padding to native layout and reserves the inset separately", async () => {
    const { container } = await render(
      <ScrollInset bottom={36}>
        <ScrollView testID="relative" contentClassName="pad-relative" />
      </ScrollInset>,
    );
    expect(screen.getByTestId("relative")).toHaveProp("contentContainerStyle", {
      paddingBottom: "10%",
    });
    expect(container.queryAll((node) => node.props["style"]?.height === 36)).toHaveLength(1);
  });

  it("explicit zero beats defaults", async () => {
    const page = (contentPaddingTop?: number, progressViewOffset?: number): ReactElement => {
      const props = { contentPaddingTop, progressViewOffset, onRefresh: jest.fn() };
      return (
        <ScrollDefaultsContext
          value={{
            contentPaddingTop: 123,
            progressViewOffset: 150,
            contentInsetAdjustmentBehavior: "never",
          }}
        >
          <ScrollView {...props} />
          <List {...props} data={[]} renderItem={() => undefined} />
        </ScrollDefaultsContext>
      );
    };
    const utils = await render(page());
    const check = (top: number, refresh: number): void => {
      const hosts = utils.container.queryAll((node) => node.type === "RCTScrollView");
      expect(hosts).toHaveLength(2);
      for (const host of hosts) {
        expect(StyleSheet.flatten(host.props["contentContainerStyle"]).paddingTop).toBe(top);
        expect(host.props["contentInsetAdjustmentBehavior"]).toBe("never");
        expect(host.props["refreshControl"].props.progressViewOffset).toBe(refresh);
      }
    };
    check(123, 150);
    await utils.rerender(page(0));
    check(0, 150);
    for (const offset of [0, 36, 123, 150]) {
      await utils.rerender(page(undefined, offset));
      check(123, offset);
    }
  });

  it("renders children", async () => {
    await render(
      <ScrollView testID="s">
        <Text>row</Text>
      </ScrollView>,
    );
    expect(screen.getByTestId("s")).toBeOnTheScreen();
    expect(screen.getByText("row")).toBeOnTheScreen();
  });

  it("passes horizontal and contentClassName", async () => {
    await render(<ScrollView testID="s" horizontal contentClassName="gap-4" />);
    expect(screen.getByTestId("s")).toHaveProp("horizontal", true);
  });

  it("pins a horizontal row's cross axis to its content height", async () => {
    // RN's ScrollView base style is flexGrow:1 — inside an auto-height list cell it would
    // swallow the cell's leftover space and overflow the row's siblings past the cell.
    await render(
      <ScrollView testID="h" horizontal>
        <Text>chip</Text>
      </ScrollView>,
    );
    expect(screen.getByTestId("h")).toHaveStyle({ flexGrow: 0 });
    await render(
      <ScrollView testID="v">
        <Text>row</Text>
      </ScrollView>,
    );
    expect(screen.getByTestId("v")).not.toHaveStyle({ flexGrow: 0 });
  });

  it("consumes the TopBar contract and resets it for nested vertical scrollers", async () => {
    await render(
      <TopBarHarness>
        <ScrollView testID="outer">
          <ScrollView testID="inner" />
        </ScrollView>
      </TopBarHarness>,
    );
    expect(screen.getByTestId("outer")).toHaveProp("contentContainerStyle", { paddingTop: 123 });
    expect(screen.getByTestId("inner")).not.toHaveProp("contentContainerStyle", {
      paddingTop: 123,
    });
  });

  it("horizontal scrollers ignore the TopBar contract", async () => {
    await render(
      <TopBarHarness>
        <ScrollView testID="horizontal" horizontal />
      </TopBarHarness>,
    );
    expect(screen.getByTestId("horizontal")).not.toHaveProp("contentContainerStyle", {
      paddingTop: 123,
    });
  });

  it("registers its scroll-to-top with the nearest scope", async () => {
    const scrollTo = jest.spyOn(RNScrollView.prototype, "scrollTo").mockReturnValue(undefined);
    const controller = createScrollToTopController();
    await render(
      <ScrollToTopScope controller={controller}>
        <ScrollView testID="s" />
      </ScrollToTopScope>,
    );
    controller.scrollToTop();
    expect(scrollTo).toHaveBeenCalledWith({ y: 0, animated: true });
    scrollTo.mockRestore();
  });
});
