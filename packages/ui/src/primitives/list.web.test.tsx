import { act, render, screen } from "@testing-library/react";
import { createRef } from "react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { useItemVisible } from "../media/item-visibility";
import { ScrollInset } from "../scroll/scroll-inset";
import { createScrollToTopController } from "../scroll/scroll-to-top";
import { ScrollToTopScope } from "../scroll/scroll-to-top-scope";
import { List } from "./list";
import type { ListAnchor, ListAnchorStore, ListHandle } from "./list.types";

type Row = { id: string };

const DATA: Row[] = Array.from({ length: 8 }, (_, i) => ({ id: `row-${i}` }));

type Rect = {
  top: number;
  bottom: number;
  height: number;
  left: number;
  right: number;
  width: number;
};

const rect = (top: number, height: number): Rect => ({
  top,
  bottom: top + height,
  height,
  left: 0,
  right: 100,
  width: 100,
});

// A controllable LegendList stand-in: rows render as divs, and the imperative state feeds the
// anchor/pin logic with explicit geometry. Row rects are viewport-relative — a simulated scroll
// shifts them, like a real window scroll does.
type FakeList = {
  rects: Map<number, Rect>;
  /** The `useViewability` callbacks registered by rendered rows — tests fire tokens through them. */
  callbacks: Array<(token: { index: number; isViewable: boolean }) => void>;
  scroll: number;
  scrollLength: number;
  startBuffered: number;
  endBuffered: number;
  positionAt: (index: number) => number;
  sizeAt: () => number;
  scrollToIndex: ReturnType<typeof vi.fn>;
  scrollToOffset: ReturnType<typeof vi.fn>;
  lastProps: Record<string, unknown>;
  state: () => {
    startBuffered: number;
    endBuffered: number;
    scroll: number;
    scrollLength: number;
    elementAtIndex: (
      index: number,
    ) => { getBoundingClientRect: () => Rect | undefined } | undefined;
    positionAtIndex: (index: number) => number;
    sizeAtIndex: (index: number) => number;
  };
};

const fake = vi.hoisted((): FakeList => {
  const rects = new Map<number, Rect>();
  return {
    callbacks: [] as Array<(token: { index: number; isViewable: boolean }) => void>,
    rects,
    scroll: 0,
    scrollLength: 2000,
    startBuffered: 0,
    endBuffered: 0,
    positionAt: (index: number): number => index * 40,
    sizeAt: (): number => 40,
    scrollToIndex: vi.fn(),
    scrollToOffset: vi.fn(),
    lastProps: {},
    state() {
      return {
        startBuffered: this.startBuffered,
        endBuffered: this.endBuffered,
        scroll: this.scroll,
        scrollLength: this.scrollLength,
        elementAtIndex: (index: number) =>
          rects.has(index) ? { getBoundingClientRect: () => rects.get(index) } : undefined,
        positionAtIndex: this.positionAt,
        sizeAtIndex: this.sizeAt,
      };
    },
  };
});

vi.mock("@legendapp/list/react", async () => {
  const React = await import("react");
  const LegendList = ({
    ref: refProp,
    data,
    renderItem,
    keyExtractor,
    ListHeaderComponent,
    ListEmptyComponent,
    ListFooterComponent,
    ...props
  }: {
    ref?: unknown;
    data: ReadonlyArray<Row>;
    renderItem: (info: { item: Row; index: number }) => ReactElement;
    keyExtractor?: (item: Row, index: number) => string;
    ListHeaderComponent?: unknown;
    ListEmptyComponent?: unknown;
    ListFooterComponent?: unknown;
    [key: string]: unknown;
  }): ReactElement => {
    React.useImperativeHandle(refProp as Parameters<typeof React.useImperativeHandle>[0], () => ({
      getState: () => fake.state(),
      scrollToIndex: fake.scrollToIndex,
      scrollToOffset: fake.scrollToOffset,
    }));
    React.useEffect(() => {
      fake.lastProps = props;
    });
    const part = (component: unknown): ReactElement | null => {
      if (component === undefined || component === null) {
        return null;
      }
      if (typeof component === "function") {
        return React.createElement(component as () => ReactElement);
      }
      return component as ReactElement;
    };
    if (data.length === 0) {
      return React.createElement("div", {}, part(ListEmptyComponent));
    }
    return React.createElement(
      "div",
      {},
      part(ListHeaderComponent),
      data.map((item, index) =>
        React.createElement(
          "div",
          { key: keyExtractor?.(item, index) ?? index },
          renderItem({ item, index }),
        ),
      ),
      part(ListFooterComponent),
    );
  };
  const useViewability = (
    callback: (token: { index: number; isViewable: boolean }) => void,
  ): void => {
    fake.callbacks.push(callback);
  };
  return { LegendList, useViewability };
});

const renderRow = ({ item }: { item: Row }): ReactElement => <div>{item.id}</div>;

function anchorStore(initial?: ListAnchor): ListAnchorStore & { current: ListAnchor | undefined } {
  const store = {
    current: initial,
    get() {
      return this.current;
    },
    set(anchor: ListAnchor) {
      this.current = anchor;
    },
  };
  return store;
}

// A window scroll moves every rendered row by the delta — viewport-relative geometry stays
// consistent, as it does in a real document.
function setScrollY(y: number): void {
  const delta = y - globalThis.scrollY;
  defineScrollY(y);
  for (const [index, r] of fake.rects) {
    fake.rects.set(index, { ...r, top: r.top - delta, bottom: r.bottom - delta });
  }
}

// Initial placement without the shift — the rects already describe the wanted layout.
function defineScrollY(y: number): void {
  Object.defineProperty(globalThis, "scrollY", {
    value: y,
    configurable: true,
    writable: true,
  });
}

const resizeCallbacks: Array<() => void> = [];
function fireResize(): void {
  for (const callback of resizeCallbacks.splice(0)) {
    callback();
  }
}

// The settle listener uses `scrollend` where the DOM supports it and an rAF-coalesced scroll
// elsewhere — fire both so the test covers whichever path is live.
function fireSettledScroll(): void {
  globalThis.dispatchEvent(new Event("scroll"));
  globalThis.dispatchEvent(new Event("scrollend"));
}

async function flushFrames(frames = 12): Promise<void> {
  // rAF chains schedule the next frame inside the callback, so one big advance drains them.
  await act(async () => {
    vi.advanceTimersByTime(frames * 20);
    await Promise.resolve();
  });
}

describe("List (web)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    fake.rects.clear();
    fake.scroll = 0;
    fake.scrollLength = 2000;
    fake.startBuffered = 0;
    fake.endBuffered = DATA.length - 1;
    fake.lastProps = {};
    fake.scrollToIndex.mockReset();
    fake.scrollToOffset.mockReset();
    fake.callbacks.length = 0;
    for (let i = 0; i < DATA.length; i += 1) {
      fake.rects.set(i, rect(i * 40 - 20, 40));
    }
    defineScrollY(0);
    Object.defineProperty(globalThis, "innerHeight", {
      value: 800,
      configurable: true,
      writable: true,
    });
    Object.assign(globalThis, {
      // A landing corrective scroll fires a scroll event, like a real window does — that is what
      // clears the in-flight flag once the offset lands inside the hysteresis.
      scrollTo: vi.fn((options?: { top?: number }) => {
        setScrollY(options?.top ?? 0);
        globalThis.globalThis.dispatchEvent(new Event("scroll"));
      }),
    });
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: () => void) {
          resizeCallbacks.push(callback);
        }
        observe = (): void => undefined;
        unobserve = (): void => undefined;
        disconnect = (): void => undefined;
      },
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("changes clearance without moving the anchor", async () => {
    const anchor = { key: "row-0", offset: -20 };
    const store = anchorStore(anchor);
    const page = (bottom: number, data = DATA): ReactElement => (
      <ScrollInset bottom={bottom}>
        <List
          windowScroll
          data={data}
          keyExtractor={(row) => row.id}
          renderItem={renderRow}
          contentPaddingBottom={4}
          scrollAnchor={store}
          maintainVisibleContentPosition
        />
      </ScrollInset>
    );
    const { rerender } = render(page(0));
    expect(fake.lastProps["contentContainerStyle"]).toStrictEqual({ paddingBottom: 4 });
    rerender(page(36));
    expect(fake.lastProps["contentContainerStyle"]).toStrictEqual({ paddingBottom: 40 });
    const rows = [{ id: "a" }, { id: "b" }, ...DATA];
    rerender(page(36, rows));
    await flushFrames();
    expect(globalThis.scrollY).toBe(80);
    for (const height of [720, 420]) {
      globalThis.innerHeight = height;
      fireResize();
      await flushFrames();
      expect(fake.rects.get(2)?.top).toBe(-20);
      expect(store.current).toStrictEqual(anchor);
    }
    rerender(page(0, rows));
    expect(fake.lastProps["contentContainerStyle"]).toStrictEqual({ paddingBottom: 4 });
    expect(store.current).toStrictEqual(anchor);
  });

  it("renders ListEmptyComponent when data is empty", () => {
    render(
      <List
        data={[]}
        estimatedItemSize={40}
        renderItem={({ item }: { item: Row }) => <div>{item.id}</div>}
        ListEmptyComponent={<div>empty</div>}
      />,
    );
    expect(screen.getByText("empty")).toBeDefined();
  });

  it("renders header and footer", () => {
    render(
      <List
        data={DATA}
        keyExtractor={(row) => row.id}
        estimatedItemSize={40}
        renderItem={({ item }) => <div>{item.id}</div>}
        ListHeaderComponent={<div>header</div>}
        ListFooterComponent={<div>footer</div>}
      />,
    );
    expect(screen.getByText("header")).toBeDefined();
    expect(screen.getByText("footer")).toBeDefined();
  });

  it("exposes an imperative scrollToIndex handle through the ref prop", () => {
    const ref = createRef<ListHandle>();
    render(
      <List
        ref={ref}
        data={DATA}
        keyExtractor={(row) => row.id}
        estimatedItemSize={40}
        renderItem={({ item }: { item: Row }) => <div>{item.id}</div>}
      />,
    );
    expect(ref.current).not.toBeNull();
    expect(() => ref.current?.scrollToIndex(1, { viewPosition: 0 })).not.toThrow();
  });

  it("seeds the anchor store from the top row while idle at the top", async () => {
    const store = anchorStore();
    render(
      <List
        data={DATA}
        keyExtractor={(row) => row.id}
        estimatedItemSize={40}
        renderItem={renderRow}
        scrollAnchor={store}
        windowScroll
      />,
    );
    // Row 0 is the first whose bottom edge is below the viewport top; its top is the offset.
    expect(store.current).toStrictEqual({ key: "row-0", offset: -20 });
    await flushFrames();
    // Already aligned — the pin never scrolls the window.
    expect(globalThis.scrollTo).not.toHaveBeenCalled();
  });

  it("records the anchor when scrolling settles", async () => {
    const store = anchorStore();
    setScrollY(500);
    render(
      <List
        data={DATA}
        keyExtractor={(row) => row.id}
        estimatedItemSize={40}
        renderItem={renderRow}
        scrollAnchor={store}
        windowScroll
      />,
    );
    // No row intersects the viewport top, so nothing is capturable.
    expect(store.current).toBeUndefined();

    // The reader settles with row 2 straddling the top.
    for (const i of [0, 1]) {
      fake.rects.set(i, rect(i * 40 - 150, 40));
    }
    fake.rects.set(2, rect(-30, 40));
    fireSettledScroll();
    await flushFrames();
    expect(store.current).toStrictEqual({ key: "row-2", offset: -30 });
  });

  it("re-aligns the stored anchor row on remount", async () => {
    const store = anchorStore({ key: "row-2", offset: 100 });
    // The stored row now sits 150px below where the pin wants it.
    fake.rects.set(2, rect(250, 40));
    render(
      <List
        data={DATA}
        keyExtractor={(row) => row.id}
        estimatedItemSize={40}
        renderItem={renderRow}
        scrollAnchor={store}
        windowScroll
      />,
    );
    // scrollY(0) + row.top(250) − offset(100): the corrective lands the row back at its offset.
    expect(globalThis.scrollTo).toHaveBeenCalledWith({ top: 150, behavior: "auto" });
    await flushFrames();
    // Once the row lands the pin settles instead of scrolling forever.
    expect(fake.rects.get(2)?.top).toBe(100);
    expect(globalThis.scrollTo).toHaveBeenCalledTimes(1);
  });

  it("keeps the pin inside the 32px hysteresis and releases it beyond", async () => {
    const store = anchorStore({ key: "row-0", offset: -20 });
    render(
      <List
        data={DATA}
        keyExtractor={(row) => row.id}
        estimatedItemSize={40}
        renderItem={renderRow}
        scrollAnchor={store}
        windowScroll
      />,
    );
    await flushFrames();

    // A scroll event landing 31px off the owned offset is absorbed, not a takeover.
    setScrollY(31);
    globalThis.dispatchEvent(new Event("scroll"));

    // Beyond the hysteresis an outside writer owns the window: the pin releases permanently.
    setScrollY(33);
    globalThis.dispatchEvent(new Event("scroll"));

    fake.rects.set(0, rect(-80, 40));
    fireResize();
    await flushFrames();
    expect(globalThis.scrollTo).not.toHaveBeenCalled();
  });

  it("re-aligns a silent drift within the hysteresis and drops the pin on a silent takeover", async () => {
    const store = anchorStore({ key: "row-0", offset: -20 });
    render(
      <List
        data={DATA}
        keyExtractor={(row) => row.id}
        estimatedItemSize={40}
        renderItem={renderRow}
        scrollAnchor={store}
        windowScroll
      />,
    );
    await flushFrames();

    // Content shifted the pin 31px without a scroll event (a row mounted above): restore it.
    setScrollY(31);
    fireResize();
    expect(globalThis.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "auto" });
    await flushFrames();

    // A silent jump far off the owned offset is an outside writer — the pin drops for good.
    setScrollY(900);
    fireResize();
    setScrollY(1500);
    fireResize();
    await flushFrames();
    expect(globalThis.scrollTo).toHaveBeenCalledTimes(1);
  });

  it("re-issues scrollToIndex until the row lands at the requested offset", async () => {
    const ref = createRef<ListHandle>();
    render(
      <List
        ref={ref}
        data={DATA}
        keyExtractor={(row) => row.id}
        estimatedItemSize={40}
        renderItem={renderRow}
      />,
    );
    act(() => {
      ref.current?.scrollToIndex(2, { viewOffset: 10 });
    });
    expect(fake.scrollToIndex).toHaveBeenCalledWith({
      index: 2,
      viewPosition: 0,
      viewOffset: 10,
      animated: false,
    });
    // Still short of the target (position 80 − offset 10 = 70 vs scroll 0): it retries per frame.
    await flushFrames(2);
    expect(vi.mocked(fake.scrollToIndex).mock.calls.length).toBeGreaterThan(1);

    fake.scroll = 70;
    const calls = vi.mocked(fake.scrollToIndex).mock.calls.length;
    await flushFrames();
    // Aligned: the loop settles on its own.
    expect(fake.scrollToIndex).toHaveBeenCalledTimes(calls);
  });

  it("cancels a pending scrollToIndex retry loop on user input", async () => {
    const ref = createRef<ListHandle>();
    render(
      <List
        ref={ref}
        data={DATA}
        keyExtractor={(row) => row.id}
        estimatedItemSize={40}
        renderItem={renderRow}
      />,
    );
    act(() => {
      ref.current?.scrollToIndex(2, { viewOffset: 10 });
    });
    globalThis.dispatchEvent(new Event("wheel"));
    const calls = vi.mocked(fake.scrollToIndex).mock.calls.length;
    await flushFrames();
    expect(fake.scrollToIndex).toHaveBeenCalledTimes(calls);
  });

  it("reports the window scroll offset through onScrollOffset", () => {
    const onScrollOffset = vi.fn();
    render(
      <List
        data={DATA}
        keyExtractor={(row) => row.id}
        estimatedItemSize={40}
        renderItem={renderRow}
        onScrollOffset={onScrollOffset}
        windowScroll
      />,
    );
    // The real window position is reported immediately — a restored scroll fires no event.
    expect(onScrollOffset).toHaveBeenCalledWith(0);

    setScrollY(200);
    globalThis.dispatchEvent(new Event("scroll"));
    expect(onScrollOffset).toHaveBeenCalledWith(200);
  });

  it("maps list props onto the underlying LegendList", () => {
    const onEndReached = vi.fn();
    render(
      <List
        data={DATA}
        keyExtractor={(row) => row.id}
        estimatedItemSize={40}
        renderItem={renderRow}
        contentPaddingBottom={96}
        maintainVisibleContentPosition
        initialScrollIndex={3}
        onEndReached={onEndReached}
      />,
    );
    expect(fake.lastProps).toMatchObject({
      contentContainerStyle: { paddingBottom: 96 },
      maintainVisibleContentPosition: { data: true, size: true },
      initialScrollIndex: 3,
    });
    act(() => {
      (fake.lastProps["onEndReached"] as () => void)();
    });
    expect(onEndReached).toHaveBeenCalled();
  });

  it("opens at the end and keeps following it with stickToEnd", () => {
    render(
      <List
        data={DATA}
        keyExtractor={(row) => row.id}
        estimatedItemSize={40}
        stickToEnd
        renderItem={renderRow}
      />,
    );
    expect(fake.lastProps).toMatchObject({ initialScrollAtEnd: true, maintainScrollAtEnd: true });
  });

  it("fills its contained wrapper but leaves window-scroll lists unsized", () => {
    const { unmount } = render(
      <List
        data={DATA}
        keyExtractor={(row) => row.id}
        estimatedItemSize={40}
        className="min-h-0 flex-1"
        renderItem={renderRow}
      />,
    );
    expect(fake.lastProps).toMatchObject({ style: { height: "100%" } });
    unmount();
    render(
      <List
        data={DATA}
        keyExtractor={(row) => row.id}
        estimatedItemSize={40}
        windowScroll
        className="flex-1"
        renderItem={renderRow}
      />,
    );
    expect(fake.lastProps).not.toHaveProperty("style");
  });

  it("does not move the opening position without stickToEnd", () => {
    render(
      <List
        data={DATA}
        keyExtractor={(row) => row.id}
        estimatedItemSize={40}
        renderItem={renderRow}
      />,
    );
    expect(fake.lastProps).not.toHaveProperty("initialScrollAtEnd");
    expect(fake.lastProps).not.toHaveProperty("maintainScrollAtEnd");
  });

  it("scrolls the window to the top through the scroll-to-top controller", () => {
    const controller = createScrollToTopController();
    render(
      <ScrollToTopScope controller={controller}>
        <List
          data={DATA}
          keyExtractor={(row) => row.id}
          estimatedItemSize={40}
          renderItem={renderRow}
          windowScroll
        />
      </ScrollToTopScope>,
    );
    setScrollY(400);
    act(() => {
      controller.scrollToTop();
    });
    expect(globalThis.scrollTo).toHaveBeenCalledWith({ top: 0 });
  });

  it("releases an in-flight anchor when its owner jumps", async () => {
    const controller = createScrollToTopController();
    render(
      <ScrollToTopScope controller={controller}>
        <List
          data={DATA}
          keyExtractor={(row) => row.id}
          renderItem={renderRow}
          windowScroll
          scrollAnchor={anchorStore({ key: "row-1", offset: 0 })}
        />
      </ScrollToTopScope>,
    );
    expect(globalThis.scrollY).toBe(20);
    act(() => {
      controller.scrollToTop();
    });
    await flushFrames();
    expect(globalThis.scrollY).toBe(0);
  });

  it("provides ItemVisibilityContext driven by the 50% viewability config", () => {
    function Row({ item }: { item: Row }): ReactElement {
      const { index, visible } = useItemVisible();
      return <output data-testid={`vis-${item.id}`}>{`${index}:${visible}`}</output>;
    }
    render(<List data={DATA.slice(0, 3)} renderItem={({ item }) => <Row item={item} />} />);
    // The LegendList gets the same config id + threshold the native list uses.
    expect(fake.lastProps["viewabilityConfig"]).toStrictEqual({
      id: "item-visibility",
      itemVisiblePercentThreshold: 50,
    });
    // Rows start invisible until the list reports them viewable.
    expect(screen.getByTestId("vis-row-0").textContent).toBe("0:false");
    const [, rowOne] = fake.callbacks;
    act(() => {
      rowOne?.({ index: 1, isViewable: true });
    });
    expect(screen.getByTestId("vis-row-1").textContent).toBe("1:true");
    expect(screen.getByTestId("vis-row-0").textContent).toBe("0:false");
  });

  it("reports the rows now half visible, ascending, through onViewableIndices", () => {
    const onViewableIndices = vi.fn();
    render(
      <List
        data={DATA}
        renderItem={renderRow}
        keyExtractor={(row) => row.id}
        onViewableIndices={onViewableIndices}
      />,
    );
    const onViewable = fake.lastProps["onViewableItemsChanged"] as (info: {
      viewableItems: Array<{ index: number | null }>;
    }) => void;
    onViewable({ viewableItems: [{ index: 3 }, { index: 1 }, { index: null }] });
    expect(onViewableIndices).toHaveBeenLastCalledWith([1, 3]);
  });
});
