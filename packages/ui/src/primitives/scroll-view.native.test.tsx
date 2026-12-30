import { describe, expect, it, jest } from "@jest/globals";
import { render, renderHook, screen } from "@testing-library/react-native";
import type { ReactElement, ReactNode } from "react";
import { Platform, ScrollView as RNScrollView, StyleSheet, View } from "react-native";
import { usePanGesture } from "react-native-gesture-handler";

import type * as UniwindMock from "../../testing/uniwind";
import { GestureBoundary } from "../gestures/gesture-boundary";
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
      case "grow justify-end":
        return { flexGrow: 1, justifyContent: "flex-end" };
      case "pb-1":
        return { paddingBottom: 4 };
      case "py-16":
        return { paddingVertical: 64 };
      case "p-2":
        return { padding: 8 };
      case "pt-[10%]":
        return { paddingTop: "10%" };
      case "p-2 py-16 pt-1":
        return { padding: 8, paddingVertical: 64, paddingTop: 4 };
      case "pb-[10%] gap-4":
        return { paddingBottom: "10%", gap: 16 };
      default:
        return {};
    }
  },
}));

function padding(id: string, width = 400): number {
  const host = screen.getByTestId(id);
  const column = screen.getByTestId(`${id}-row`).parent;
  let total = 0;
  for (const value of [host.props["contentContainerStyle"], column?.props["style"]]) {
    const style = StyleSheet.flatten(value);
    const edge = style?.paddingBottom ?? style?.paddingVertical ?? style?.padding ?? 0;
    total += typeof edge === "string" ? (Number(edge.replace("%", "")) * width) / 100 : edge;
  }
  return total;
}

function layoutStyle(id: string) {
  const column = StyleSheet.flatten(screen.getByTestId(`${id}-row`).parent?.props["style"]);
  return column?.display === "contents"
    ? StyleSheet.flatten(screen.getByTestId(id).props["contentContainerStyle"])
    : column;
}

// RN's Jest host exposes the content container style on the scroller. Account for
// every fixed-height child and intervening gap in the rendered column.
function contentHeight(width: number): number {
  const column = screen.getByTestId("relative-row").parent;
  if (column === null) {
    throw new Error("Missing row container");
  }
  const rows = column.queryAll((node) => node.parent === column);
  const height = rows.reduce(
    (total, row) => total + StyleSheet.flatten(row.props["style"]).height,
    0,
  );
  const { gap } = layoutStyle("relative");
  return height + (rows.length - 1) * gap + padding("relative", width);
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
              <View testID="outer-row" />
              <ScrollView testID="inner" contentClassName={contentClassName}>
                <View testID="inner-row" />
              </ScrollView>
            </ScrollView>
            <ScrollView testID="strip" horizontal contentClassName={contentClassName}>
              <View testID="strip-row" />
            </ScrollView>
            <ScrollView testID="form" keyboardAware contentClassName={contentClassName}>
              <View testID="form-row" />
            </ScrollView>
          </ScrollInset>,
        );
        expect(padding("outer")).toBe(spacing + bottom);
        expect(padding("form")).toBe(spacing + bottom);
        expect(padding("inner")).toBe(spacing);
        expect(padding("strip")).toBe(spacing);
      }
    }
  });

  it.each([false, true])(
    "keeps children mounted across axes with keyboardAware=%s",
    async (keyboardAware) => {
      const { result } = await renderHook(() => usePanGesture({}));
      const page = (horizontal: boolean, bottom: number, pan?: typeof result.current) => (
        <GestureBoundary pan={pan}>
          <ScrollInset bottom={bottom}>
            <ScrollView
              horizontal={horizontal}
              keyboardAware={keyboardAware}
              testID="page"
              contentClassName="pb-1"
            >
              <View testID="page-row" />
            </ScrollView>
          </ScrollInset>
        </GestureBoundary>
      );
      const view = await render(page(false, 0));
      const row = screen.getByTestId("page-row");
      for (const pan of [undefined, result.current, undefined]) {
        for (const bottom of [0, 36, 0]) {
          for (const [horizontal, clearance] of [
            [true, 0],
            [false, bottom],
          ] as const) {
            await view.rerender(page(horizontal, bottom, pan));
            expect(row).toBeOnTheScreen();
            expect(screen.getByTestId("page")).toHaveProp("horizontal", horizontal);
            expect(padding("page")).toBe(4 + clearance);
          }
        }
      }
    },
  );

  it("lets bottom-aligned content grow through the scroll container", async () => {
    const page = (bottom: number) => (
      <ScrollInset bottom={bottom}>
        <ScrollView testID="frame" contentClassName="grow justify-end">
          <View testID="frame-row" style={{ height: 40 }} />
        </ScrollView>
      </ScrollInset>
    );
    const view = await render(page(0));
    expect(screen.getByTestId("frame")).toHaveProp("contentContainerStyle", {
      flexGrow: 1,
      justifyContent: "flex-end",
    });
    for (const bottom of [0, 36, 0]) {
      await view.rerender(page(bottom));
      const style = StyleSheet.flatten(screen.getByTestId("frame").props["contentContainerStyle"]);
      expect(style?.flexGrow).toBe(1);
      expect(layoutStyle("frame")).toMatchObject({
        flexGrow: 1,
        justifyContent: "flex-end",
      });
      expect(padding("frame")).toBe(bottom);
    }
  });

  it("adds exactly the inset to percentage-padded content with a gap", async () => {
    const page = (bottom: number, keyboardAware: boolean, extra?: ReactElement) => (
      <ScrollInset bottom={bottom}>
        <ScrollView
          testID="relative"
          keyboardAware={keyboardAware}
          contentClassName="pb-[10%] gap-4"
        >
          <View testID="relative-row" style={{ height: 1000 }} />
          {extra}
        </ScrollView>
      </ScrollInset>
    );
    const view = await render(page(0, false));
    for (const aware of [false, true]) {
      await view.rerender(page(0, aware));
      const row = screen.getByTestId("relative-row");
      for (const [extra, height] of [
        [undefined, 1000],
        [<View key="extra" style={{ height: 80 }} />, 1096],
      ] as const) {
        for (const bottom of [0, 36, 0]) {
          await view.rerender(page(bottom, aware, extra));
          expect(contentHeight(400)).toBe(height + 40 + bottom);
          expect(contentHeight(640)).toBe(height + 64 + bottom);
          expect(screen.getByTestId("relative-row")).toBe(row);
          expect(layoutStyle("relative")).toMatchObject({ paddingBottom: "10%", gap: 16 });
        }
      }
    }
  });

  it("explicit zero beats defaults", async () => {
    const page = (
      contentPaddingTop?: number,
      progressViewOffset?: number,
      className?: string,
    ): ReactElement => {
      const props = { contentPaddingTop, progressViewOffset, onRefresh: jest.fn() };
      return (
        <ScrollDefaultsContext
          value={{
            contentPaddingTop: 123,
            progressViewOffset: 150,
            contentInsetAdjustmentBehavior: "never",
          }}
        >
          <ScrollView {...props} contentClassName="py-16">
            <View testID="top-row" />
          </ScrollView>
          <List {...props} className={className} data={[]} renderItem={() => undefined} />
        </ScrollDefaultsContext>
      );
    };
    const utils = await render(page());
    const check = (top = 123, refresh = 150): void => {
      const hosts = utils.container.queryAll((node) => node.type === "RCTScrollView");
      expect(hosts).toHaveLength(2);
      expect(screen.getByTestId("top-row").parent).toHaveStyle({
        paddingTop: 0,
        paddingVertical: 64,
      });
      for (const host of hosts) {
        expect(StyleSheet.flatten(host.props["contentContainerStyle"]).paddingTop).toBe(top);
        expect(host.props["contentInsetAdjustmentBehavior"]).toBe("never");
        expect(host.props["refreshControl"].props.progressViewOffset).toBe(refresh);
      }
    };
    check(123, 150);
    const original = Platform.OS;
    try {
      for (const platform of ["ios", "android"] as const) {
        Platform.OS = platform;
        for (const className of [undefined, "p-2", "py-16", "p-2 py-16 pt-1", "pt-[10%]"]) {
          for (const [top, offset] of [
            [undefined, undefined],
            [0, undefined],
            [undefined, 0],
            [undefined, 36],
            [undefined, 123],
            [undefined, 150],
          ] as const) {
            await utils.rerender(page(top, offset, className));
            check(top, offset);
          }
        }
      }
    } finally {
      Platform.OS = original;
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
