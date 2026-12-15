import { beforeAll, describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { createRef, useState } from "react";
import type { ReactElement } from "react";
import { Pressable, ScrollView as RNScrollView, Text, View } from "react-native";

import { useGrowInPlace } from "../scroll/grow-in-place";
import { List } from "./list";
import type { ListHandle } from "./list.types";

jest.mock("uniwind", () => ({
  withUniwind: (component: unknown) => component,
  useResolveClassNames: () => ({}),
}));

// Legend List drives Animated values outside the act queue, which React logs.
const consoleError = console.error;
beforeAll(() => {
  jest.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
    if (typeof args[0] === "string" && args[0].includes("not configured to support act")) {
      return;
    }
    consoleError(...args);
  });
});

type Row = { id: string };

const DATA: Row[] = Array.from({ length: 1000 }, (_, i) => ({ id: `row-${i}` }));

function RowView({ id }: Row): ReactElement {
  return (
    <View testID="row" style={{ height: 40 }}>
      <Text>{id}</Text>
    </View>
  );
}

async function fireListLayout(utils: Awaited<ReturnType<typeof render>>): Promise<void> {
  const scrolls = utils.container.queryAll((i) => i.type === "RCTScrollView");
  await Promise.all(
    scrolls.map(async (scroll) =>
      fireEvent(scroll, "layout", { nativeEvent: { layout: { width: 400, height: 800 } } }),
    ),
  );
}

describe("List (native)", () => {
  it("virtualizes 1,000 rows down to a bounded window", async () => {
    const utils = await render(
      <List
        data={DATA}
        keyExtractor={(row) => row.id}
        estimatedItemSize={40}
        renderItem={({ item }) => <RowView {...item} />}
      />,
    );
    await fireListLayout(utils);
    await waitFor(() => {
      expect(screen.queryAllByTestId("row").length).toBeGreaterThan(0);
    });
    expect(screen.queryAllByTestId("row").length).toBeLessThanOrEqual(40);
  });

  it("hides the vertical scroll indicator", async () => {
    const utils = await render(
      <List
        data={DATA.slice(0, 3)}
        estimatedItemSize={40}
        renderItem={({ item }) => <RowView {...item} />}
      />,
    );
    const [scroll] = utils.container.queryAll((i) => i.type === "RCTScrollView");
    expect(scroll?.props["showsVerticalScrollIndicator"]).toBe(false);
  });

  it("opens at the newest row and keeps it in view with stickToEnd", async () => {
    const utils = await render(
      <List
        data={DATA.slice(0, 100)}
        keyExtractor={(row) => row.id}
        estimatedItemSize={40}
        stickToEnd
        renderItem={({ item }) => <RowView {...item} />}
      />,
    );
    await fireListLayout(utils);
    await waitFor(() => {
      expect(screen.queryAllByTestId("row").length).toBeGreaterThan(0);
    });
    expect(screen.getByText("row-99")).toBeOnTheScreen();
    expect(screen.queryByText("row-0")).toBeNull();
  });

  // LegendList normalizes an omitted prop to size stabilization, so an explicit `false` has to
  // reach it as `false` — otherwise the scroll view still gets `minIndexForVisible` anchoring.
  it("turns size anchoring off with maintainVisibleContentPosition={false}", async () => {
    const utils = await render(
      <List
        data={DATA.slice(0, 3)}
        keyExtractor={(row) => row.id}
        estimatedItemSize={40}
        maintainVisibleContentPosition={false}
        renderItem={({ item }) => <RowView {...item} />}
      />,
    );
    await fireListLayout(utils);
    await waitFor(() => {
      expect(screen.queryAllByTestId("row").length).toBeGreaterThan(0);
    });
    const [scroll] = utils.container.queryAll((i) => i.type === "RCTScrollView");
    expect(scroll?.props["maintainVisibleContentPosition"]).toBeUndefined();
  });

  it("anchors the scroll view with maintainVisibleContentPosition", async () => {
    const utils = await render(
      <List
        data={DATA.slice(0, 3)}
        keyExtractor={(row) => row.id}
        estimatedItemSize={40}
        maintainVisibleContentPosition
        renderItem={({ item }) => <RowView {...item} />}
      />,
    );
    const [scroll] = utils.container.queryAll((i) => i.type === "RCTScrollView");
    expect(scroll?.props["maintainVisibleContentPosition"]).toStrictEqual({
      minIndexForVisible: 0,
    });
  });

  // Android scrolls a child into view when it takes input focus — the first focusable row below
  // the fold would drag a freshly opened list past its intended offset.
  it("does not scroll to a newly focused child on Android", async () => {
    const utils = await render(
      <List
        data={DATA.slice(0, 3)}
        keyExtractor={(row) => row.id}
        estimatedItemSize={40}
        renderItem={({ item }) => <RowView {...item} />}
      />,
    );
    const [scroll] = utils.container.queryAll((i) => i.type === "RCTScrollView");
    expect(scroll?.props["scrollsChildToFocus"]).toBe(false);
  });

  it("reapplies the opening offset once the content is sized", async () => {
    const scrollTo = jest.spyOn(RNScrollView.prototype, "scrollTo").mockReturnValue(undefined);
    try {
      const utils = await render(
        <List
          data={DATA.slice(0, 3)}
          keyExtractor={(row) => row.id}
          estimatedItemSize={40}
          initialScrollOffset={150}
          minContentHeight={1000}
          renderItem={({ item }) => <RowView {...item} />}
        />,
      );
      const [scroll] = utils.container.queryAll((i) => i.type === "RCTScrollView");
      const onContentSizeChange = scroll?.props["onContentSizeChange"] as
        | ((width: number, height: number) => void)
        | undefined;
      expect(onContentSizeChange).toBeDefined();
      scrollTo.mockClear();
      await act(async () => {
        onContentSizeChange?.(400, 1000);
        await Promise.resolve();
      });
      expect(scrollTo).toHaveBeenCalledWith({ y: 150, animated: false });
    } finally {
      scrollTo.mockRestore();
    }
  });

  it("renders ListEmptyComponent when data is empty", async () => {
    await render(
      <List
        data={[]}
        estimatedItemSize={40}
        renderItem={({ item }: { item: Row }) => <RowView {...item} />}
        ListEmptyComponent={<Text>empty</Text>}
      />,
    );
    expect(screen.getByText("empty")).toBeDefined();
  });

  it("renders header and footer", async () => {
    await render(
      <List
        data={DATA.slice(0, 3)}
        keyExtractor={(row) => row.id}
        estimatedItemSize={40}
        renderItem={({ item }) => <RowView {...item} />}
        ListHeaderComponent={<Text>header</Text>}
        ListFooterComponent={<Text>footer</Text>}
      />,
    );
    expect(screen.getByText("header")).toBeDefined();
    expect(screen.getByText("footer")).toBeDefined();
  });

  it("exposes an imperative scrollToIndex handle through the ref prop", async () => {
    const ref = createRef<ListHandle>();
    const utils = await render(
      <List
        ref={ref}
        data={DATA.slice(0, 3)}
        keyExtractor={(row) => row.id}
        estimatedItemSize={40}
        renderItem={({ item }) => <RowView {...item} />}
      />,
    );
    await fireListLayout(utils);
    expect(ref.current).not.toBeNull();
    expect(() => ref.current?.scrollToIndex(1, { viewPosition: 0 })).not.toThrow();
    expect(() => ref.current?.scrollToOffset(40, { animated: true })).not.toThrow();
  });

  // A row growing on its own re-renders below LegendList's container, which would only learn the
  // new size from the asynchronous onLayout and overlap the rows below for a frame or more. The
  // row must measure itself in the growth's own commit and hand the size to the list.
  it("measures a row that grows in place in the same commit", async () => {
    const measure = jest.spyOn(View.prototype, "measure");
    const utils = await render(
      <List
        data={DATA.slice(0, 3)}
        keyExtractor={(row) => row.id}
        estimatedItemSize={40}
        renderItem={({ item }) => <GrowerRow id={item.id} />}
      />,
    );
    await fireListLayout(utils);
    await waitFor(() => {
      expect(screen.getByTestId("grow-row-0")).toBeOnTheScreen();
    });
    // Containers stay untouchable until laid out; report their layouts like the native side.
    const containers = utils.container.queryAll(isLaidOutView);
    for (const container of containers) {
      await fireEvent(container, "layout", {
        nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 40 } },
      });
    }
    measure.mockClear();
    await fireEvent.press(screen.getByTestId("grow-row-0"));
    expect(screen.getByTestId("grown-row-0")).toBeOnTheScreen();
    expect(measure).toHaveBeenCalledTimes(1);
    measure.mockRestore();
  });

  it("applies a grow-in-place change immediately outside a list", async () => {
    await render(<Grower2 />);
    await fireEvent.press(screen.getByTestId("grow-outside"));
    expect(screen.getByTestId("grown-outside")).toBeOnTheScreen();
  });
});

function Grower2(): ReactElement {
  const growInPlace = useGrowInPlace();
  const [grown, setGrown] = useState(false);
  return (
    <Pressable
      testID="grow-outside"
      onPress={() => {
        growInPlace(() => {
          setGrown(true);
        });
      }}
    >
      <View testID={grown ? "grown-outside" : "small-outside"} />
    </Pressable>
  );
}

function GrowerRow({ id }: Row): ReactElement {
  const growInPlace = useGrowInPlace();
  const [grown, setGrown] = useState(false);
  return (
    <Pressable
      testID={`grow-${id}`}
      onPress={() => {
        growInPlace(() => {
          setGrown(true);
        });
      }}
    >
      <View testID={grown ? `grown-${id}` : `small-${id}`} style={{ height: grown ? 120 : 40 }} />
    </Pressable>
  );
}

/** A host view listening for its layout — LegendList's item containers. */
function isLaidOutView(node: { type: unknown; props: { onLayout?: unknown } }): boolean {
  return node.type === "View" && typeof node.props.onLayout === "function";
}
