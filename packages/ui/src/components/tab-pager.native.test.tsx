import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, render, screen, within } from "@testing-library/react-native";
import { useEffect } from "react";
import type { ReactElement } from "react";
import { I18nManager, Text, View } from "react-native";

import { useTabPage } from "./tab-page";
import { TabPager, TabPagerHeader } from "./tab-pager";

type Land = (finished?: boolean) => void;

let mockLand: Land | undefined;
let mockReducedMotion = false;

// The upstream mock lands every timing at once; hold the slide's completion so a test can look at
// the pager mid-slide and land it explicitly.
jest.mock("react-native-reanimated", () => ({
  ...jest.requireActual<Record<string, unknown>>("react-native-reanimated"),
  useReducedMotion: () => mockReducedMotion,
  withTiming: (to: number, _config: unknown, land?: Land) => {
    mockLand = land;
    return to;
  },
}));

jest.mock("../hooks/use-viewport", () => ({
  useViewport: () => ({ width: 400, height: 800 }),
}));

type Key = "posts" | "replies" | "videos" | "photos";
const SLOTS: Record<Key, number> = { posts: 0, replies: 1, videos: 2, photos: 2 };
const reporters = new Map<Key, (offsetY: number) => void>();
const scrolled = new Map<Key, number[]>();

function Page({ name }: { name: Key }): ReactElement {
  const { owner, initialScrollOffset, onScrollOffset, registerScroller } = useTabPage();
  useEffect(() => {
    reporters.set(name, onScrollOffset);
  });
  useEffect(
    () =>
      registerScroller((offsetY) => {
        scrolled.set(name, [...(scrolled.get(name) ?? []), offsetY]);
      }),
    [name, registerScroller],
  );
  return (
    <View testID={`page-${name}`}>
      <TabPagerHeader />
      <Text testID={`role-${name}`}>{owner ? "owner" : "arriving"}</Text>
      <Text testID={`offset-${name}`}>{String(initialScrollOffset)}</Text>
    </View>
  );
}

function Pager({ value }: { value: Key }): ReactElement {
  return (
    <TabPager
      value={value}
      slots={SLOTS}
      syncOffset={300}
      header={<Text testID="header">header</Text>}
      renderPage={(key) => <Page name={key} />}
      testID="pager"
    />
  );
}

type HostProps = {
  style?: unknown;
  testID?: string;
  pointerEvents?: string;
  accessibilityElementsHidden?: boolean;
};

/** The host props of the element wrapping `testID`'s element. */
function parentProps(testID: string, includeHiddenElements = false): HostProps {
  return (screen.getByTestId(testID, { includeHiddenElements }).parent?.props ?? {}) as HostProps;
}

/** The page's track position, in px: its slot times the 400px viewport. */
function pageX(name: Key): number {
  // The frame's style is `[absoluteFill, { width, transform }]`.
  const style = [parentProps(`page-${name}`).style].flat(Number.POSITIVE_INFINITY) as Array<{
    transform?: [{ translateX: number }];
  }>;
  return (
    style.find((entry) => entry?.transform !== undefined)?.transform?.[0].translateX ?? Number.NaN
  );
}

/** The track's translateX — the view holding the page frames. */
function trackX(page: Key): number {
  const frame = screen.getByTestId(`page-${page}`).parent;
  const style = [(frame?.parent?.props as HostProps | undefined)?.style].flat(
    Number.POSITIVE_INFINITY,
  ) as Array<{ transform?: [{ translateX: number }] }>;
  return (
    style.find((entry) => entry?.transform !== undefined)?.transform?.[0].translateX ?? Number.NaN
  );
}

/** The one header copy on screen — readable, touchable — and where it sits. */
function shownHeader(): { inside: string; props: HostProps } {
  const [header, ...others] = screen.getAllByTestId("header");
  expect(others).toHaveLength(0);
  for (const scope of ["pager-header", "page-posts", "page-replies", "page-videos"]) {
    const root = screen.queryByTestId(scope, { includeHiddenElements: true });
    if (root !== null && within(root).queryByTestId("header") === header) {
      return { inside: scope, props: (header?.parent?.props ?? {}) as HostProps };
    }
  }
  return { inside: "nowhere", props: {} };
}

/** The header copy's translateY in the pager overlay. */
function overlayY(): number {
  const style = [
    (screen.getByTestId("pager-header", { includeHiddenElements: true }).props as HostProps).style,
  ].flat(Number.POSITIVE_INFINITY) as Array<{ transform?: [{ translateY: number }] }>;
  return (
    style.find((entry) => entry?.transform !== undefined)?.transform?.[0].translateY ?? Number.NaN
  );
}

/**
 * Lets an in-place swap, which waits one frame for its scroll to apply, complete. The frame is
 * faked (see the tests), so only this advance may fire it.
 */
async function nextFrame(): Promise<void> {
  await act(() => {
    jest.advanceTimersToNextFrame();
  });
}

async function land(): Promise<void> {
  const pending = mockLand;
  mockLand = undefined;
  await act(() => {
    pending?.(true);
  });
}

beforeEach(() => {
  mockLand = undefined;
  mockReducedMotion = false;
  reporters.clear();
  scrolled.clear();
});

afterEach(() => {
  Object.defineProperty(I18nManager, "isRTL", { value: false, configurable: true });
});

describe("TabPager (native)", () => {
  it("mounts only the selected page at rest", async () => {
    await render(<Pager value="posts" />);
    expect(screen.getByTestId("role-posts")).toHaveTextContent("owner");
    expect(screen.queryByTestId("page-replies")).toBeNull();
    // At rest the page's own copy of the header is the one on screen, inside its scroll view.
    expect(shownHeader().inside).toBe("page-posts");
  });

  it("slides a later tab in from the right and parks the old page on landing", async () => {
    const view = await render(<Pager value="posts" />);
    await view.rerender(<Pager value="replies" />);
    // Mid-slide both pages are mounted; the leaving page still owns the shared header.
    expect(screen.getByTestId("role-posts")).toHaveTextContent("owner");
    expect(screen.getByTestId("role-replies")).toHaveTextContent("arriving");
    expect(pageX("replies") - pageX("posts")).toBe(400);
    // The pages' copies would slide away clipped by their scroll views; the pager's copy stands in,
    // while the pages' copies keep their layout but leave sight, touch and screen readers.
    expect(shownHeader().inside).toBe("pager-header");
    for (const name of ["posts", "replies"] as const) {
      const copy = within(screen.getByTestId(`page-${name}`)).getByTestId("header", {
        includeHiddenElements: true,
      }).parent?.props as HostProps;
      expect(copy.pointerEvents).toBe("none");
      expect(copy.accessibilityElementsHidden).toBe(true);
    }
    await land();
    // The left page stays mounted off the track — untouchable and out of the a11y tree — so a
    // return shows its feed at once.
    expect(screen.queryByTestId("page-posts")).toBeNull();
    const parked = parentProps("page-posts", true);
    expect(parked.pointerEvents).toBe("none");
    expect(parked.accessibilityElementsHidden).toBe(true);
    expect(screen.getByTestId("role-replies")).toHaveTextContent("owner");
    // At rest every transform is back to identity: Android drops a page held in place by two
    // cancelling offsets from its accessibility tree.
    expect(pageX("replies")).toBe(0);
    expect(trackX("replies")).toBe(0);
    expect(shownHeader().inside).toBe("page-replies");
    expect(parentProps("header", false).pointerEvents).toBe("auto");
    expect(
      (screen.getByTestId("pager-header", { includeHiddenElements: true }).props as HostProps)
        .pointerEvents,
    ).toBe("none");
    expect(mockLand).toBeUndefined();
  });

  it("slides an earlier tab in from the left", async () => {
    const view = await render(<Pager value="replies" />);
    await view.rerender(<Pager value="posts" />);
    expect(pageX("posts") - pageX("replies")).toBe(-400);
  });

  it("mirrors the slide direction in right-to-left layouts", async () => {
    Object.defineProperty(I18nManager, "isRTL", { value: true, configurable: true });
    const view = await render(<Pager value="posts" />);
    await view.rerender(<Pager value="replies" />);
    expect(pageX("replies") - pageX("posts")).toBe(-400);
  });

  it("slides one screen width however many tabs it skips", async () => {
    const view = await render(<Pager value="posts" />);
    await view.rerender(<Pager value="videos" />);
    expect(pageX("videos") - pageX("posts")).toBe(400);
  });

  it("swaps tabs that share a slot in place", async () => {
    // Fake timers pin the in-place swap's animation frame — only nextFrame() may land it.
    jest.useFakeTimers();
    const view = await render(<Pager value="videos" />);
    await view.rerender(<Pager value="photos" />);
    // The incoming page waits hidden in the same slot for one frame, never sliding.
    expect(parentProps("page-photos", true).pointerEvents).toBe("none");
    expect(mockLand).toBeUndefined();
    await nextFrame();
    expect(screen.queryByTestId("page-videos")).toBeNull();
    expect(screen.getByTestId("role-photos")).toHaveTextContent("owner");
    expect(mockLand).toBeUndefined();
  });

  it("switches at once under reduced motion", async () => {
    mockReducedMotion = true;
    jest.useFakeTimers();
    const view = await render(<Pager value="posts" />);
    await view.rerender(<Pager value="replies" />);
    await nextFrame();
    expect(screen.queryByTestId("page-posts")).toBeNull();
    expect(screen.getByTestId("role-replies")).toHaveTextContent("owner");
    expect(mockLand).toBeUndefined();
  });

  it("completes a running slide when another tab is selected", async () => {
    const view = await render(<Pager value="posts" />);
    await view.rerender(<Pager value="replies" />);
    await view.rerender(<Pager value="videos" />);
    expect(screen.queryByTestId("page-posts")).toBeNull();
    expect(screen.getByTestId("role-replies")).toHaveTextContent("owner");
    expect(screen.getByTestId("role-videos")).toHaveTextContent("arriving");
    expect(pageX("videos") - pageX("replies")).toBe(400);
    await land();
    expect(screen.queryByTestId("page-replies")).toBeNull();
  });

  it("ignores a landing that a newer selection overtook", async () => {
    const view = await render(<Pager value="posts" />);
    await view.rerender(<Pager value="replies" />);
    const stale = mockLand;
    await view.rerender(<Pager value="videos" />);
    await act(() => {
      stale?.(true);
    });
    expect(screen.getByTestId("role-videos")).toHaveTextContent("arriving");
    await land();
    expect(screen.getByTestId("role-videos")).toHaveTextContent("owner");
  });

  it("opens a new page at the owner's offset, capped at the sync offset", async () => {
    const view = await render(<Pager value="posts" />);
    await act(() => {
      reporters.get("posts")?.(120);
    });
    await view.rerender(<Pager value="replies" />);
    expect(screen.getByTestId("offset-replies")).toHaveTextContent("120");
    // The pager's header copy sits exactly where the owner's scrolled copy was.
    expect(overlayY()).toBe(-120);
    // The arriving page's own reports never count until it owns the screen.
    await act(() => {
      reporters.get("replies")?.(40);
    });
    await land();
    await act(() => {
      reporters.get("replies")?.(900);
    });
    await view.rerender(<Pager value="videos" />);
    expect(screen.getByTestId("offset-videos")).toHaveTextContent("300");
  });

  // Regression: a page seen before opened wherever it was left, so after the header pinned on one
  // tab the next showed its header half-scrolled under the pinned tab row.
  it("scrolls a parked page to the owner's offset before it slides back in", async () => {
    const view = await render(<Pager value="posts" />);
    await view.rerender(<Pager value="replies" />);
    await land();
    await act(() => {
      reporters.get("replies")?.(120);
    });
    await view.rerender(<Pager value="posts" />);
    expect(scrolled.get("posts")).toStrictEqual([120]);
    await land();
    await act(() => {
      reporters.get("posts")?.(900);
    });
    await view.rerender(<Pager value="replies" />);
    // Past the sync offset the header is pinned: the returning page opens right below it.
    expect(scrolled.get("replies")).toStrictEqual([300]);
  });

  // Regression: swapping a dropdown tab's choices remounted the page every time, so it flashed
  // empty at the top before its feed came back.
  it("keeps both choices of a shared slot mounted and syncs the returning one", async () => {
    jest.useFakeTimers();
    const view = await render(<Pager value="videos" />);
    await view.rerender(<Pager value="photos" />);
    await nextFrame();
    await act(() => {
      reporters.get("photos")?.(120);
    });
    await view.rerender(<Pager value="videos" />);
    expect(scrolled.get("videos")).toStrictEqual([120]);
    await nextFrame();
    expect(screen.getByTestId("role-videos")).toHaveTextContent("owner");
    expect(parentProps("page-photos", true).accessibilityElementsHidden).toBe(true);
  });
});
