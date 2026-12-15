import { describe, expect, it, jest } from "@jest/globals";
import { TrueSheet } from "@lodev09/react-native-true-sheet";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement, ReactNode } from "react";
import { useSharedValue } from "react-native-reanimated";

import { TopBarScrollContext } from "../components/top-bar-scroll";
import { List } from "./list";
import { ScrollView } from "./scroll-view";
import { Sheet } from "./sheet";
import { Text } from "./text";

type Fiber = {
  type?: unknown;
  return?: Fiber | null;
  stateNode?: unknown;
};

// The reanimated TrueSheet jest mock renders its children inline, so the sheet's props
// and instance methods are reachable only through the fiber of a child.
function trueSheetInstance(text: string): TrueSheet {
  let fiber = screen.getByText(text).unstable_fiber as Fiber | null;
  while (fiber !== null && fiber !== undefined && fiber.type !== TrueSheet) {
    fiber = fiber.return ?? null;
  }
  if (fiber === null || fiber === undefined) {
    throw new Error("TrueSheet instance not found");
  }
  return fiber.stateNode as TrueSheet;
}

function TopBarHarness({ children }: { readonly children: ReactNode }): ReactElement {
  const scrollOffset = useSharedValue(0);
  const hidden = useSharedValue(0);
  return (
    <TopBarScrollContext
      value={{
        scrollOffset,
        hidden,
        contentPaddingTop: 123,
        progressViewOffset: 123,
        onScrollBeginDrag: () => undefined,
        onMomentumScrollBegin: () => undefined,
        onScrollEndDrag: () => undefined,
        onMomentumScrollEnd: () => undefined,
      }}
    >
      {children}
    </TopBarScrollContext>
  );
}

describe("Sheet (native) presence", () => {
  const sheet = (open: boolean): ReactElement => (
    <Sheet open={open} onOpenChange={() => undefined} title="Actions">
      <Text>content</Text>
    </Sheet>
  );

  it("renders nothing while closed", async () => {
    await render(sheet(false));
    expect(screen.queryByText("content")).toBeNull();
  });

  it("mounts when it opens", async () => {
    const { rerender } = await render(sheet(false));
    await rerender(sheet(true));
    expect(screen.getByText("content")).toBeOnTheScreen();
  });

  it("stays mounted while closing and unmounts on didDismiss", async () => {
    const { rerender } = await render(sheet(true));
    await fireEvent(screen.getByText("content"), "didPresent");
    await act(async () => {
      await rerender(sheet(false));
    });
    expect(screen.getByText("content")).toBeOnTheScreen();
    await fireEvent(screen.getByText("content"), "didDismiss");
    expect(screen.queryByText("content")).toBeNull();
  });

  it("dismisses a presented sheet its parent unmounts", async () => {
    const { unmount } = await render(sheet(true));
    await fireEvent(screen.getByText("content"), "didPresent");
    const instance = trueSheetInstance("content");
    await unmount();
    expect(instance.dismiss).toHaveBeenCalledTimes(1);
  });

  it("dismisses a sheet its parent unmounts while it is still presenting", async () => {
    const { unmount } = await render(sheet(true));
    const instance = trueSheetInstance("content");
    await unmount();
    expect(instance.dismiss).toHaveBeenCalledTimes(1);
  });

  it("does not dismiss again once the sheet reported its dismissal", async () => {
    const { rerender, unmount } = await render(sheet(true));
    await fireEvent(screen.getByText("content"), "didPresent");
    const instance = trueSheetInstance("content");
    await act(async () => {
      await rerender(sheet(false));
    });
    await fireEvent(screen.getByText("content"), "didDismiss");
    await unmount();
    expect(instance.dismiss).toHaveBeenCalledTimes(1);
  });

  it("presents again when re-opened during teardown", async () => {
    const { rerender } = await render(sheet(true));
    await fireEvent(screen.getByText("content"), "didPresent");
    await act(async () => {
      await rerender(sheet(false));
    });
    await rerender(sheet(true));
    await fireEvent(screen.getByText("content"), "didDismiss");
    expect(screen.getByText("content")).toBeOnTheScreen();
  });
});

describe("Sheet (native)", () => {
  it("presents the TrueSheet when open and shows the title", async () => {
    await render(
      <Sheet open onOpenChange={() => undefined} title="Actions">
        <Text>content</Text>
      </Sheet>,
    );
    const sheet = trueSheetInstance("content");
    expect(sheet.props.detents).toStrictEqual(["auto"]);
    // Present-on-mount: the library presents the sheet once its native view exists.
    expect(sheet.props.initialDetentIndex).toBe(0);
    expect(screen.getByText("Actions")).toBeOnTheScreen();
    expect(screen.getByText("content")).toBeOnTheScreen();
  });

  it("dismisses when open flips to false and reports swipe dismissal", async () => {
    const onOpenChange = jest.fn();
    const { rerender } = await render(
      <Sheet open onOpenChange={onOpenChange} title="Actions">
        <Text>content</Text>
      </Sheet>,
    );
    await fireEvent(screen.getByText("content"), "didPresent");
    await act(async () => {
      await rerender(
        <Sheet open={false} onOpenChange={onOpenChange} title="Actions">
          <Text>content</Text>
        </Sheet>,
      );
    });
    const sheet = trueSheetInstance("content");
    expect(sheet.dismiss).toHaveBeenCalled();
    // fireEvent walks the fiber tree up to the TrueSheet's onDidDismiss prop.
    await fireEvent(screen.getByText("content"), "didDismiss");
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("passes dismissible through to TrueSheet", async () => {
    await render(
      <Sheet open onOpenChange={() => undefined} title="T" dismissible={false}>
        <Text>content</Text>
      </Sheet>,
    );
    expect(trueSheetInstance("content").props.dismissible).toBe(false);
  });

  it("maps snap points to detents", async () => {
    await render(
      <Sheet open onOpenChange={() => undefined} title="T" snapPoints={[0.5, 1]}>
        <Text>content</Text>
      </Sheet>,
    );
    expect(trueSheetInstance("content").props.detents).toStrictEqual([0.5, 1]);
  });

  it("announces a hidden title without hiding the content", async () => {
    await render(
      <Sheet open onOpenChange={() => undefined} title="Actions" titleHidden>
        <Text>content</Text>
      </Sheet>,
    );
    // The title must not label the content container: on iOS a labelled
    // parent hides its children from the accessibility tree.
    expect(screen.getByLabelText("Actions")).toBeOnTheScreen();
    expect(screen.queryByText("Actions")).toBeNull();
    expect(screen.getByText("content")).toBeOnTheScreen();
  });

  it("defaults to dimmed and forwards dimmed, scrollable and footer", async () => {
    await render(
      <Sheet
        open
        onOpenChange={() => undefined}
        title="T"
        dimmed={false}
        scrollable
        footer={<Text>footer bar</Text>}
      >
        <Text>content</Text>
      </Sheet>,
    );
    await sizeScrollableBody();
    const sheet = trueSheetInstance("content");
    expect(sheet.props.dimmed).toBe(false);
    // v4: scroll ownership lives on the scrollable child the primitive mounts.
    expect(sheet.props.scrollableRef).toBeDefined();
    // The footer floats above the body, pinned to the sheet's bottom edge.
    expect(sheet.props.footerOptions).toStrictEqual({ position: "absolute" });
    // The mock renders the footer inline below the children.
    expect(screen.getByText("footer bar")).toBeOnTheScreen();
  });

  it("resets Text nesting inside the sheet and its footer", async () => {
    await render(
      <Text className="text-post" testID="outer">
        outer{" "}
        <Sheet
          open
          onOpenChange={() => undefined}
          title="T"
          footer={<Text testID="sheet-footer">foot</Text>}
        >
          <Text testID="sheet-content">content</Text>
        </Sheet>
      </Text>,
    );
    // The mock renders children and the footer prop inline, so both resolve context at
    // their render positions — each is reset to the default size.
    expect(screen.getByTestId("sheet-content")).toHaveProp("className", "text-body");
    expect(screen.getByTestId("sheet-footer")).toHaveProp("className", "text-body");
  });

  it("keeps dimmed on and leaves scrollable off by default", async () => {
    await render(
      <Sheet open onOpenChange={() => undefined} title="T">
        <Text>content</Text>
      </Sheet>,
    );
    const sheet = trueSheetInstance("content");
    expect(sheet.props.dimmed).toBe(true);
    expect(sheet.props.scrollableRef).toBeUndefined();
  });
});

/** Fires the native layout that sizes the scrollable body — children mount only after it. */
async function sizeScrollableBody(): Promise<void> {
  await act(async () => {
    await fireEvent(screen.getByTestId("sheet-scrollable-body"), "layout", {
      nativeEvent: { layout: { x: 0, y: 0, width: 402, height: 471 } },
    });
  });
}

describe("Sheet (native) scrollable", () => {
  it("mounts no children until the body reports a height, then renders them", async () => {
    await render(
      <Sheet open onOpenChange={() => undefined} title="T" snapPoints={[0.5, 1]} scrollable>
        <Text>content</Text>
      </Sheet>,
    );
    expect(screen.queryByText("content")).toBeNull();
    await sizeScrollableBody();
    expect(screen.getByText("content")).toBeOnTheScreen();
  });

  it("a List inside a scrollable sheet publishes its scrollable to the sheet's scrollableRef", async () => {
    await render(
      <Sheet open onOpenChange={() => undefined} title="T" snapPoints={[0.5, 1]} scrollable>
        <List data={["a", "b"]} renderItem={({ item }) => <Text>{item}</Text>} />
      </Sheet>,
    );
    await sizeScrollableBody();
    // LegendList mounts no rows in jest — reach the TrueSheet via the (always rendered) title.
    const sheet = trueSheetInstance("T");
    expect(sheet.props.scrollableRef?.current).not.toBeNull();
  });

  it("a ScrollView inside a scrollable sheet publishes its scrollable to the sheet's scrollableRef", async () => {
    await render(
      <Sheet open onOpenChange={() => undefined} title="T" snapPoints={[0.5, 1]} scrollable>
        <ScrollView>
          <Text>content</Text>
        </ScrollView>
      </Sheet>,
    );
    await sizeScrollableBody();
    expect(trueSheetInstance("T").props.scrollableRef?.current).not.toBeNull();
  });
});

describe("Sheet TopBar isolation", () => {
  it("does not leak the screen TopBar contract into a sheet list", async () => {
    const utils = await render(
      <TopBarHarness>
        <Sheet open onOpenChange={() => undefined} title="Actions" scrollable>
          <List data={["row"]} renderItem={({ item }) => <Text>{item}</Text>} />
        </Sheet>
      </TopBarHarness>,
    );
    await fireEvent(screen.getByTestId("sheet-scrollable-body"), "layout", {
      nativeEvent: { layout: { width: 400, height: 600 } },
    });
    const [scroll] = utils.container.queryAll((instance) => instance.type === "RCTScrollView");
    expect(scroll?.props["contentContainerStyle"]?.paddingTop).not.toBe(123);
  });
});
