import { beforeAll, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { usePanGesture } from "react-native-gesture-handler";

import { testStrings } from "../../test-support/strings";
import { useReducedMotion } from "../hooks/use-reduced-motion";
import { UiProvider } from "../provider/ui-provider";
import { ReorderList } from "./reorder-list";
import { Text } from "./text";

jest.mock("../hooks/use-reduced-motion", () => ({
  useReducedMotion: jest.fn(() => false),
}));

jest.mock("react-native-gesture-handler", () => ({
  GestureDetector: ({ children }: { children: ReactElement }): unknown => children,
  useManualGesture: () => ({}),
  usePanGesture: jest.fn((config: unknown) => config),
}));

type PanConfig = {
  readonly onBegin: () => void;
  readonly onUpdate: (event: { translationY: number }) => void;
  readonly onFinalize: () => void;
};

/**
 * The pan config `usePanGesture` captured for one row — one call per row per render, in order, so
 * the last batch of `ITEMS.length` calls holds the latest render's configs.
 */
function panAt(row: number): PanConfig {
  const { calls } = jest.mocked(usePanGesture).mock;
  const config = calls.at(row - ITEMS.length)?.[0] as PanConfig | undefined;
  if (config === undefined) {
    throw new Error(`no pan config captured for row ${row}`);
  }
  return config;
}

const ITEMS = [
  { key: "a", label: "Alpha" },
  { key: "b", label: "Beta" },
  { key: "c", label: "Gamma" },
];

const ROW_HEIGHT = 44;

function tree(items: typeof ITEMS, onMove: jest.Mock): ReactElement {
  return (
    <UiProvider strings={testStrings}>
      <ReorderList
        items={items}
        keyOf={(item) => item.key}
        rowHeight={ROW_HEIGHT}
        renderItem={(item) => <Text>{item.label}</Text>}
        handleLabel={(item) => `Reorder ${item.label}`}
        onMove={onMove}
        testID="list"
      />
    </UiProvider>
  );
}

async function renderList(
  onMove = jest.fn(),
  items: typeof ITEMS = ITEMS,
): Promise<{
  onMove: jest.Mock;
  rerender: (items: typeof ITEMS) => Promise<void>;
  getByTestId: (id: string) => { props: { style?: unknown } };
}> {
  const result = await render(tree(items, onMove));
  return {
    onMove,
    // A bare rerender only schedules the update — flush it through act so the animated styles
    // re-evaluate against the shared values the gesture wrote.
    rerender: async (next) => {
      await act(async () => {
        await result.rerender(tree(next, onMove));
        await Promise.resolve();
      });
    },
    getByTestId: (id) => result.getByTestId(id),
  };
}

/** The row's translateY, resolved by the mocked useAnimatedStyle at the last render. */
function translateY(
  getByTestId: (id: string) => { props: { style?: unknown } },
  key: string,
): number {
  const style = getByTestId(`list-row-${key}`).props.style as {
    transform: Array<{ translateY?: number }>;
  };
  return style.transform[0]?.translateY ?? 0;
}

/** A manual frame queue: driving rAF by hand keeps the frame boundary deterministic. */
const pendingFrames = new Map<number, (time: number) => void>();
let frameIds = 0;

function mockFrames(): void {
  // oxlint-disable-next-line eslint/no-restricted-properties -- a manual frame queue, not a real-time wait
  globalThis.requestAnimationFrame = (callback: (time: number) => void): number => {
    const id = ++frameIds;
    pendingFrames.set(id, callback);
    return id;
  };
  globalThis.cancelAnimationFrame = (id: number | null | undefined): void => {
    if (id !== null && id !== undefined) {
      pendingFrames.delete(id);
    }
  };
}

/** Run the callbacks the component scheduled for the next frame. */
async function nextFrame(): Promise<void> {
  const callbacks = [...pendingFrames.values()];
  pendingFrames.clear();
  await act(async () => {
    for (const callback of callbacks) {
      callback(0);
    }
    await Promise.resolve();
  });
}

describe("ReorderList (native)", () => {
  beforeAll(() => {
    mockFrames();
  });

  beforeEach(() => {
    pendingFrames.clear();
  });

  it("gives every row's handle a labeled accessibility action set", async () => {
    await renderList();
    // First row: only moveDown; last: only moveUp — the impossible action is omitted.
    expect(screen.getByTestId("list-handle-a")).toHaveProp("accessibilityActions", [
      { name: "moveDown", label: "Move down" },
    ]);
    expect(screen.getByTestId("list-handle-b")).toHaveProp("accessibilityActions", [
      { name: "moveUp", label: "Move up" },
      { name: "moveDown", label: "Move down" },
    ]);
    expect(screen.getByTestId("list-handle-c")).toHaveProp("accessibilityActions", [
      { name: "moveUp", label: "Move up" },
    ]);
    expect(screen.getByTestId("list-handle-b")).toHaveProp("accessibilityLabel", "Reorder Beta");
  });

  it("calls onMove from the accessibility actions and clamps at the ends", async () => {
    const { onMove } = await renderList();
    await fireEvent(screen.getByTestId("list-handle-b"), "accessibilityAction", {
      nativeEvent: { actionName: "moveUp" },
    });
    expect(onMove).toHaveBeenCalledWith(1, 0);
    await fireEvent(screen.getByTestId("list-handle-a"), "accessibilityAction", {
      nativeEvent: { actionName: "moveUp" },
    });
    await fireEvent(screen.getByTestId("list-handle-c"), "accessibilityAction", {
      nativeEvent: { actionName: "moveDown" },
    });
    expect(onMove).toHaveBeenCalledTimes(1);
  });

  it("moves a row when the pan releases on another slot", async () => {
    const { onMove } = await renderList();
    const pan = panAt(1);
    // scheduleOnRN reaches callMove through a queued microtask, not synchronously.
    await act(async () => {
      pan.onBegin();
      pan.onUpdate({ translationY: ROW_HEIGHT });
      pan.onFinalize();
      await Promise.resolve();
    });
    expect(onMove).toHaveBeenCalledWith(1, 2);
  });

  it("does not move when the drop lands back on the same slot", async () => {
    const { onMove } = await renderList();
    const pan = panAt(1);
    await act(async () => {
      pan.onBegin();
      pan.onUpdate({ translationY: ROW_HEIGHT / 4 });
      pan.onFinalize();
      await Promise.resolve();
    });
    expect(onMove).not.toHaveBeenCalled();
  });

  it("snaps the displaced rows back when onMove refuses to reorder", async () => {
    const { rerender, getByTestId } = await renderList();
    const pan = panAt(1);
    await act(async () => {
      pan.onBegin();
      pan.onUpdate({ translationY: ROW_HEIGHT });
      pan.onFinalize();
      await Promise.resolve();
    });
    // The drag's offsets stay held while the parent decides — the row still sits displaced.
    await rerender(ITEMS);
    expect(translateY(getByTestId, "b")).toBe(ROW_HEIGHT);
    await nextFrame();
    await rerender(ITEMS);
    expect(translateY(getByTestId, "b")).toBe(0);
  });

  it("drops the pending refusal frame when the list unmounts mid-flight", async () => {
    const result = await render(tree(ITEMS, jest.fn()));
    const pan = panAt(1);
    await act(async () => {
      pan.onBegin();
      pan.onUpdate({ translationY: ROW_HEIGHT });
      pan.onFinalize();
      await Promise.resolve();
    });
    expect(pendingFrames.size).toBe(1);
    await act(async () => {
      await result.unmount();
    });
    expect(pendingFrames.size).toBe(0);
  });

  it("re-bases the offsets when the parent's reorder lands", async () => {
    const { rerender, getByTestId } = await renderList();
    const pan = panAt(1);
    await act(async () => {
      pan.onBegin();
      pan.onUpdate({ translationY: ROW_HEIGHT });
      pan.onFinalize();
      await Promise.resolve();
    });
    const moved = [ITEMS[0]!, ITEMS[2]!, ITEMS[1]!];
    await rerender(moved);
    await nextFrame();
    await rerender(moved);
    expect(translateY(getByTestId, "b")).toBe(0);
    expect(translateY(getByTestId, "c")).toBe(0);
  });

  it("renders through the reduced-motion path without animated rows", async () => {
    const reduced = jest.mocked(useReducedMotion);
    reduced.mockReturnValue(true);
    const { onMove } = await renderList();
    await fireEvent(screen.getByTestId("list-handle-b"), "accessibilityAction", {
      nativeEvent: { actionName: "moveDown" },
    });
    expect(onMove).toHaveBeenCalledWith(1, 2);
    reduced.mockReturnValue(false);
  });
});
