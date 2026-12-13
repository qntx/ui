import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement, ReactNode } from "react";
import { Platform } from "react-native";
import * as Reanimated from "react-native-reanimated";

import { NavigationContext } from "../platform/navigation";
import type { Navigation } from "../platform/navigation";
import { ScrollDragContext } from "../scroll/scroll-drag";
import { Pressable } from "./pressable";
import { PressableSurface } from "./pressable-surface";
import { SurfacePressContext } from "./pressable-surface-context";
import { Text } from "./text";

function makeNavigation(): Navigation {
  return {
    push: jest.fn((_href: string): void => undefined),
    replace: jest.fn((_href: string): void => undefined),
    setSearch: jest.fn(),
    back: jest.fn((): void => undefined),
    canGoBack: () => false,
    preload: jest.fn((_href: string): void => undefined),
    home: () => undefined,
    pushOverlay: () => () => undefined,
  };
}

function Providers({
  navigation,
  children,
}: {
  navigation: Navigation;
  children: ReactNode;
}): ReactElement {
  return <NavigationContext value={navigation}>{children}</NavigationContext>;
}

type TouchHandlers = {
  onTouchesDown?: () => void;
  onTouchesUp?: (event: { allTouches: unknown[] }) => void;
  onTouchesCancel?: (event: { allTouches: unknown[] }) => void;
};

// The release lives on the manual touch gesture, not the RN responder: jest's
// GestureDetector never feeds the gesture real touch events, so the detector is wrapped to
// capture the built gesture and fire a lift/cancel on its callbacks — the events the
// responder system never sees.
const mockCaptured: { handlers: TouchHandlers | undefined } = { handlers: undefined };

jest.mock("react-native-gesture-handler", () => {
  const actual = jest.requireActual<Record<string, unknown>>("react-native-gesture-handler");
  return {
    ...actual,
    GestureDetector: (props: {
      gesture?: { config?: TouchHandlers };
      children?: ReactNode;
    }): ReactElement => {
      // Every Pressable now carries its own manual gesture too. The surface's is the one
      // without a touches-down claim handler.
      if (
        props.gesture?.config?.onTouchesUp !== undefined &&
        props.gesture.config.onTouchesDown === undefined
      ) {
        mockCaptured.handlers = props.gesture.config;
      }
      return <>{props.children}</>;
    },
  };
});

afterEach(() => {
  // restoreAllMocks also clears jest.replaceProperty(Platform, "OS") swaps, and a leaked spy
  // must not carry its call history into the next test's assertions.
  jest.restoreAllMocks();
  mockCaptured.handlers = undefined;
});

describe("PressableSurface (native)", () => {
  it("pushes the href on press", async () => {
    const navigation = makeNavigation();
    await render(
      <Providers navigation={navigation}>
        <PressableSurface href="/notes/abc" testID="surface">
          <Text>card</Text>
        </PressableSurface>
      </Providers>,
    );
    await fireEvent(screen.getByTestId("surface"), "pressIn", {
      nativeEvent: { pageX: 100, pageY: 200, timestamp: 1000 },
    });
    await fireEvent.press(screen.getByTestId("surface"), {
      nativeEvent: { pageX: 100, pageY: 200, timestamp: 1100 },
    });
    expect(navigation.push).toHaveBeenCalledWith("/notes/abc");
  });

  it("navigates on an accessibility activation with no preceding press-in", async () => {
    const navigation = makeNavigation();
    await render(
      <Providers navigation={navigation}>
        <PressableSurface href="/notes/abc" testID="surface">
          <Text>card</Text>
        </PressableSurface>
      </Providers>,
    );
    // TalkBack's ACTION_CLICK reaches Pressability's onClick, which calls onPress directly.
    await fireEvent.press(screen.getByTestId("surface"));
    expect(navigation.push).toHaveBeenCalledWith("/notes/abc");
  });

  it("lets an inner pressable handle its own press first", async () => {
    const navigation = makeNavigation();
    const inner = jest.fn();
    await render(
      <Providers navigation={navigation}>
        <PressableSurface href="/notes/abc" testID="surface">
          <Pressable feedback="control" testID="inner" onPress={inner} />
        </PressableSurface>
      </Providers>,
    );
    await fireEvent.press(screen.getByTestId("inner"));
    expect(inner).toHaveBeenCalledTimes(1);
    expect(navigation.push).not.toHaveBeenCalled();
  });

  it("skips a press whose release moved past the tap slop", async () => {
    const navigation = makeNavigation();
    await render(
      <Providers navigation={navigation}>
        <PressableSurface href="/notes/abc" testID="surface">
          <Text>card</Text>
        </PressableSurface>
      </Providers>,
    );
    await fireEvent(screen.getByTestId("surface"), "pressIn", {
      nativeEvent: { pageX: 100, pageY: 200, timestamp: 3000 },
    });
    await fireEvent.press(screen.getByTestId("surface"), {
      nativeEvent: { pageX: 130, pageY: 200, timestamp: 3100 },
    });
    expect(navigation.push).not.toHaveBeenCalled();
  });

  it("navigates when the release moved less than the tap slop", async () => {
    const navigation = makeNavigation();
    await render(
      <Providers navigation={navigation}>
        <PressableSurface href="/notes/abc" testID="surface">
          <Text>card</Text>
        </PressableSurface>
      </Providers>,
    );
    await fireEvent(screen.getByTestId("surface"), "pressIn", {
      nativeEvent: { pageX: 100, pageY: 200, timestamp: 3000 },
    });
    await fireEvent.press(screen.getByTestId("surface"), {
      nativeEvent: { pageX: 105, pageY: 200, timestamp: 3100 },
    });
    expect(navigation.push).toHaveBeenCalledWith("/notes/abc");
  });

  it("a nested surface navigates to its own href", async () => {
    const navigation = makeNavigation();
    await render(
      <Providers navigation={navigation}>
        <PressableSurface href="/notes/outer" testID="outer">
          <PressableSurface href="/notes/inner" testID="inner">
            <Text>nested</Text>
          </PressableSurface>
        </PressableSurface>
      </Providers>,
    );
    await fireEvent(screen.getByTestId("inner"), "pressIn", {
      nativeEvent: { pageX: 100, pageY: 200, timestamp: 3000 },
    });
    await fireEvent.press(screen.getByTestId("inner"), {
      nativeEvent: { pageX: 100, pageY: 200, timestamp: 3100 },
    });
    expect(navigation.push).toHaveBeenCalledTimes(1);
    expect(navigation.push).toHaveBeenCalledWith("/notes/inner");
  });

  it("scales to 0.99 on press-in and back when the finger lifts, never opacity", async () => {
    const spring = jest.spyOn(Reanimated, "withSpring");
    const navigation = makeNavigation();
    await render(
      <Providers navigation={navigation}>
        <PressableSurface href="/notes/abc" testID="surface">
          <Text>card</Text>
        </PressableSurface>
      </Providers>,
    );
    const el = screen.getByTestId("surface");
    // The animated style carries a transform and no opacity — the old grey flash is gone.
    expect(el.props["style"]).toStrictEqual({ transform: [{ scale: 1 }] });
    await fireEvent(el, "pressIn", {
      nativeEvent: { pageX: 100, pageY: 200, timestamp: 3000 },
    });
    expect(spring).toHaveBeenLastCalledWith(0.99, { damping: 50, stiffness: 400 });
    mockCaptured.handlers?.onTouchesUp?.({ allTouches: [] });
    expect(spring).toHaveBeenLastCalledWith(1, { damping: 50, stiffness: 400 });
  });

  // The scroll container took the touch: responder terminate (pressOut) on iOS, ACTION_CANCEL
  // (touchesCancelled) on Android — either way the finger is still down and the release waits
  // for the container's drag to end.
  it.each(["ios", "android"] as const)(
    "holds the press through a scroll steal until the drag ends (%s)",
    async (os) => {
      jest.replaceProperty(Platform, "OS", os);
      const spring = jest.spyOn(Reanimated, "withSpring");
      const dragEnd = jest.fn();
      const navigation = makeNavigation();
      await render(
        <Providers navigation={navigation}>
          <ScrollDragContext value={dragEnd}>
            <PressableSurface href="/notes/abc" testID="surface">
              <Text>card</Text>
            </PressableSurface>
          </ScrollDragContext>
        </Providers>,
      );
      const el = screen.getByTestId("surface");
      await fireEvent(el, "pressIn", {
        nativeEvent: { pageX: 100, pageY: 200, timestamp: 3000 },
      });
      expect(spring).toHaveBeenLastCalledWith(0.99, { damping: 50, stiffness: 400 });
      await fireEvent(el, "pressOut");
      mockCaptured.handlers?.onTouchesCancel?.({ allTouches: [] });
      await Promise.resolve();
      expect(spring).not.toHaveBeenCalledWith(1, expect.anything());
      expect(dragEnd).toHaveBeenCalled();
      for (const call of dragEnd.mock.calls) {
        (call[0] as () => void)();
      }
      expect(spring).toHaveBeenLastCalledWith(1, { damping: 50, stiffness: 400 });
    },
  );

  it("a deferred release from an earlier press cannot pop a new press", async () => {
    const spring = jest.spyOn(Reanimated, "withSpring");
    const dragEnd = jest.fn();
    const navigation = makeNavigation();
    await render(
      <Providers navigation={navigation}>
        <ScrollDragContext value={dragEnd}>
          <PressableSurface href="/notes/abc" testID="surface">
            <Text>card</Text>
          </PressableSurface>
        </ScrollDragContext>
      </Providers>,
    );
    const el = screen.getByTestId("surface");
    await fireEvent(el, "pressIn", {
      nativeEvent: { pageX: 100, pageY: 200, timestamp: 3000 },
    });
    // Intercepted mid-press: a release is deferred to the next drag end.
    await fireEvent(el, "pressOut");
    expect(dragEnd).toHaveBeenCalledTimes(1);
    const stale = dragEnd.mock.calls[0]?.[0] as () => void;
    // A fresh press before that drag ever ended — its feedback must survive the stale callback.
    await fireEvent(el, "pressIn", {
      nativeEvent: { pageX: 100, pageY: 200, timestamp: 4000 },
    });
    expect(spring).toHaveBeenLastCalledWith(0.99, { damping: 50, stiffness: 400 });
    stale();
    expect(spring).not.toHaveBeenCalledWith(1, expect.anything());
  });

  it("does not scale without an href", async () => {
    const spring = jest.spyOn(Reanimated, "withSpring");
    await render(
      <Providers navigation={makeNavigation()}>
        <PressableSurface testID="surface">
          <Text>card</Text>
        </PressableSurface>
      </Providers>,
    );
    await fireEvent(screen.getByTestId("surface"), "pressIn", {
      nativeEvent: { pageX: 100, pageY: 200, timestamp: 3000 },
    });
    expect(spring).not.toHaveBeenCalledWith(0.99, expect.anything());
  });

  it("does not scale under reduced motion", async () => {
    jest.spyOn(Reanimated, "useReducedMotion").mockReturnValue(true);
    const spring = jest.spyOn(Reanimated, "withSpring");
    const navigation = makeNavigation();
    await render(
      <Providers navigation={navigation}>
        <PressableSurface href="/notes/abc" testID="surface">
          <Text>card</Text>
        </PressableSurface>
      </Providers>,
    );
    await fireEvent(screen.getByTestId("surface"), "pressIn", {
      nativeEvent: { pageX: 100, pageY: 200, timestamp: 3000 },
    });
    expect(spring).not.toHaveBeenCalledWith(0.99, expect.anything());
  });

  it("scales the surface when a child is pressed", async () => {
    const spring = jest.spyOn(Reanimated, "withSpring");
    const navigation = makeNavigation();
    await render(
      <Providers navigation={navigation}>
        <PressableSurface href="/notes/abc" testID="surface">
          <Pressable feedback="surface" testID="media" />
        </PressableSurface>
      </Providers>,
    );
    const media = screen.getByTestId("media");
    await fireEvent(media, "pressIn", {
      nativeEvent: { pageX: 100, pageY: 200, timestamp: 3000 },
    });
    expect(spring).toHaveBeenLastCalledWith(0.99, { damping: 50, stiffness: 400 });
    mockCaptured.handlers?.onTouchesUp?.({ allTouches: [] });
    expect(spring).toHaveBeenLastCalledWith(1, { damping: 50, stiffness: 400 });
  });

  it("forwards press-in/out to the surface context only with surface feedback", async () => {
    const pressIn = jest.fn();
    const pressOut = jest.fn();
    await render(
      <SurfacePressContext value={{ pressIn, pressOut }}>
        <Pressable feedback="surface" testID="media" />
        <Pressable feedback="control" testID="plain" />
      </SurfacePressContext>,
    );
    const media = screen.getByTestId("media");
    await fireEvent(media, "pressIn", {
      nativeEvent: { pageX: 100, pageY: 200, timestamp: 3000 },
    });
    expect(pressIn).toHaveBeenCalledTimes(1);
    await fireEvent(media, "pressOut");
    expect(pressOut).toHaveBeenCalledTimes(1);
    pressIn.mockClear();
    // A plain child carries no forwarding — its own press never reaches the surface.
    await fireEvent(screen.getByTestId("plain"), "pressIn", {
      nativeEvent: { pageX: 100, pageY: 200, timestamp: 3000 },
    });
    expect(pressIn).not.toHaveBeenCalled();
  });
});
