import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { use } from "react";

import { PressAncestorsContext } from "./press-ownership";
import { Pressable } from "./pressable";
import { Text } from "./text";

const mockReducedMotion = { value: false };

jest.mock("../hooks/use-reduced-motion", () => ({
  useReducedMotion: () => mockReducedMotion.value,
}));

describe("Pressable (native)", () => {
  beforeEach(() => {
    mockReducedMotion.value = false;
  });

  it("is discoverable as a button", async () => {
    await render(
      <Pressable feedback="control">
        <Text>tap</Text>
      </Pressable>,
    );
    expect(screen.getByRole("button")).toBeOnTheScreen();
  });

  it("calls onPress on press", async () => {
    const onPress = jest.fn();
    await render(<Pressable feedback="control" onPress={onPress} />);
    await fireEvent.press(screen.getByRole("button"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("calls onLongPress on long press with the touch point", async () => {
    const onLongPress = jest.fn();
    await render(<Pressable feedback="control" onLongPress={onLongPress} />);
    await fireEvent(screen.getByRole("button"), "longPress", {
      nativeEvent: { pageX: 12, pageY: 34 },
    });
    expect(onLongPress).toHaveBeenCalledWith({ x: 12, y: 34 });
  });

  it("does not call onPress when disabled", async () => {
    const onPress = jest.fn();
    await render(<Pressable feedback="control" onPress={onPress} disabled />);
    const el = screen.getByRole("button");
    expect(el.props).toMatchObject({ accessibilityState: { disabled: true } });
    await fireEvent.press(el);
    expect(onPress).not.toHaveBeenCalled();
  });

  it("maps selected state for tabs", async () => {
    await render(<Pressable feedback="control" role="tab" selected />);
    const el = screen.getByRole("tab");
    expect(el.props).toMatchObject({ accessibilityState: { selected: true } });
  });

  it("control renders the scale transform on the container", async () => {
    await render(<Pressable feedback="control" testID="press-scale" className="flex-1" />);
    const el = screen.getByTestId("press-scale");
    expect(el.props["style"]).toStrictEqual({ transform: [{ scale: 1 }] });
    expect(el.props["className"]).toBe("flex-1");
  });

  it("control renders opacity instead of scale under reduced motion", async () => {
    mockReducedMotion.value = true;
    await render(<Pressable feedback="control" testID="press-scale" />);
    expect(screen.getByTestId("press-scale").props["style"]).toStrictEqual({ opacity: 1 });
  });

  it("row renders the pressed overlay and clips it to the row", async () => {
    await render(
      <Pressable feedback="row" testID="row" className="min-h-11">
        <Text>row</Text>
      </Pressable>,
    );
    const el = screen.getByTestId("row");
    expect(el.props["className"]).toBe("min-h-11 overflow-hidden");
    const tree = JSON.stringify(screen.toJSON());
    expect(tree).toContain("bg-pressed absolute inset-0");
    expect(tree).toContain('"opacity":0');
  });

  it("none renders neither transform nor overlay", async () => {
    await render(
      <Pressable feedback="none" testID="plain">
        <Text>plain</Text>
      </Pressable>,
    );
    const el = screen.getByTestId("plain");
    expect(el.props["style"]).toBeUndefined();
    expect(JSON.stringify(screen.toJSON())).not.toContain("bg-pressed");
  });

  it("disabled still exposes the control without feedback state", async () => {
    await render(<Pressable feedback="control" testID="disabled" disabled />);
    expect(screen.getByTestId("disabled").props["style"]).toStrictEqual({
      transform: [{ scale: 1 }],
    });
  });

  it("runs call-site pressIn and pressOut handlers", async () => {
    const onPressIn = jest.fn();
    const onPressOut = jest.fn();
    await render(<Pressable feedback="control" testID="target" {...{ onPressIn, onPressOut }} />);
    const el = screen.getByTestId("target");
    await fireEvent(el, "pressIn");
    await fireEvent(el, "pressOut");
    expect(onPressIn).toHaveBeenCalledTimes(1);
    expect(onPressOut).toHaveBeenCalledTimes(1);
  });

  describe("surface tap slop", () => {
    // A swipe across a card target must not fire the target's onPress — the gesture belongs to
    // the list under the card (the card-swipe bug).
    it("vetoes onPress when the release moved past the tap slop", async () => {
      const onPress = jest.fn();
      await render(<Pressable feedback="surface" testID="target" onPress={onPress} />);
      const el = screen.getByTestId("target");
      await fireEvent(el, "pressIn", { nativeEvent: { pageX: 100, pageY: 200 } });
      // RN fires onPressOut before onPress on a real release — the down point must survive it.
      await fireEvent(el, "pressOut");
      await fireEvent.press(el, { nativeEvent: { pageX: 140, pageY: 200 } });
      expect(onPress).not.toHaveBeenCalled();
    });

    it("fires onPress when the release stays inside the tap slop", async () => {
      const onPress = jest.fn();
      await render(<Pressable feedback="surface" testID="target" onPress={onPress} />);
      const el = screen.getByTestId("target");
      await fireEvent(el, "pressIn", { nativeEvent: { pageX: 100, pageY: 200 } });
      await fireEvent(el, "pressOut");
      await fireEvent.press(el, { nativeEvent: { pageX: 105, pageY: 200 } });
      expect(onPress).toHaveBeenCalledTimes(1);
    });

    it("fires onPress on an activation with no press-in", async () => {
      const onPress = jest.fn();
      await render(<Pressable feedback="surface" testID="target" onPress={onPress} />);
      await fireEvent.press(screen.getByTestId("target"));
      expect(onPress).toHaveBeenCalledTimes(1);
    });

    it("leaves a non-surface target unvetoed", async () => {
      const onPress = jest.fn();
      await render(<Pressable feedback="control" testID="target" onPress={onPress} />);
      const el = screen.getByTestId("target");
      await fireEvent(el, "pressIn", { nativeEvent: { pageX: 100, pageY: 200 } });
      await fireEvent.press(el, { nativeEvent: { pageX: 140, pageY: 200 } });
      expect(onPress).toHaveBeenCalledTimes(1);
    });
  });

  describe("nested press ownership", () => {
    type DetectorNode = {
      props: {
        handlerTags?: number[];
        onGestureHandlerTouchEvent?: (event: object) => void;
        onGestureHandlerStateChange?: (event: object) => void;
      };
      parent: unknown;
    };

    // The jest HostGestureDetector is a plain View: the v3 jsEventHandler sits on its
    // onGestureHandlerTouchEvent prop and runs the worklets synchronously. Walk up from a
    // pressable to the detector View that wraps it.
    const detectorOf = (testID: string): DetectorNode["props"] => {
      let node = screen.getByTestId(testID) as unknown as DetectorNode;
      while (
        node.parent !== null &&
        typeof (node.parent as DetectorNode).props.onGestureHandlerTouchEvent !== "function"
      ) {
        node = node.parent as DetectorNode;
      }
      const props = (node.parent as DetectorNode | null)?.props ?? node.props;
      if (typeof props.onGestureHandlerTouchEvent !== "function") {
        throw new TypeError(`no gesture detector found above ${testID}`);
      }
      return props;
    };

    const touchEvent = (
      props: DetectorNode["props"],
      eventType: number,
      remainingTouches: number,
    ): void => {
      props.onGestureHandlerTouchEvent?.({
        handlerTag: props.handlerTags?.[0],
        eventType,
        numberOfTouches: remainingTouches,
        allTouches: Array.from({ length: remainingTouches }, () => ({})),
        changedTouches: [],
      });
    };
    const touchDown = (props: DetectorNode["props"]): void => {
      touchEvent(props, 1, 1);
    };
    const touchesUp = (props: DetectorNode["props"], remainingTouches: number): void => {
      touchEvent(props, 3, remainingTouches);
    };
    const touchesCancel = (props: DetectorNode["props"]): void => {
      touchEvent(props, 4, 0);
    };
    const finalize = (props: DetectorNode["props"]): void => {
      stateChange(props, 5, 2);
    };
    const stateChange = (props: DetectorNode["props"], state: number, oldState: number): void => {
      props.onGestureHandlerStateChange?.({
        handlerTag: props.handlerTags?.[0],
        state,
        oldState,
      });
    };
    const flushUi = async (): Promise<void> => {
      await act(() => {
        jest.advanceTimersByTime(0);
      });
    };

    let captured: ReadonlyArray<{ get: () => number }> = [];
    const Probe = (): null => {
      captured = use(PressAncestorsContext) as ReadonlyArray<{ get: () => number }>;
      return null;
    };

    beforeEach(() => {
      captured = [];
    });

    const ownershipTree = (show: boolean) => (
      <Pressable feedback="row" testID="outer">
        {show ? (
          <Pressable feedback="control" testID="inner">
            <Probe />
          </Pressable>
        ) : null}
      </Pressable>
    );

    it("touching the inner target claims the touch against the outer row", async () => {
      await render(
        <Pressable feedback="row" testID="outer">
          <Pressable feedback="control" testID="inner">
            <Probe />
          </Pressable>
        </Pressable>,
      );
      expect(captured).toHaveLength(2);
      // A touch inside the inner target is inside the outer too — both detectors see it.
      touchDown(detectorOf("inner"));
      touchDown(detectorOf("outer"));
      expect(captured[0]?.get()).toBe(1);
      expect(captured[1]?.get()).toBe(0);
    });

    it("finalize hands the touch back to the outer row", async () => {
      await render(
        <Pressable feedback="row" testID="outer">
          <Pressable feedback="control" testID="inner">
            <Probe />
          </Pressable>
        </Pressable>,
      );
      touchDown(detectorOf("inner"));
      touchDown(detectorOf("outer"));
      finalize(detectorOf("inner"));
      expect(captured[0]?.get()).toBe(0);
    });

    it("releases the claim on the last touch up without a state event", async () => {
      await render(
        <Pressable feedback="row" testID="outer">
          <Pressable feedback="control" testID="inner">
            <Probe />
          </Pressable>
        </Pressable>,
      );
      const inner = detectorOf("inner");
      touchDown(inner);
      touchDown(detectorOf("outer"));
      expect(captured[0]?.get()).toBe(1);
      touchesUp(inner, 0);
      expect(captured[0]?.get()).toBe(0);
      expect(captured[0]?.get()).toBeGreaterThanOrEqual(0);
    });

    it("releases the claim on touches cancel", async () => {
      await render(
        <Pressable feedback="row" testID="outer">
          <Pressable feedback="control" testID="inner">
            <Probe />
          </Pressable>
        </Pressable>,
      );
      const inner = detectorOf("inner");
      touchDown(inner);
      touchDown(detectorOf("outer"));
      expect(captured[0]?.get()).toBe(1);
      touchesCancel(inner);
      expect(captured[0]?.get()).toBe(0);
      expect(captured[0]?.get()).toBeGreaterThanOrEqual(0);
    });

    it("keeps the claim until the final finger lifts", async () => {
      await render(
        <Pressable feedback="row" testID="outer">
          <Pressable feedback="control" testID="inner">
            <Probe />
          </Pressable>
        </Pressable>,
      );
      const inner = detectorOf("inner");
      touchDown(inner);
      touchDown(inner);
      touchDown(detectorOf("outer"));
      expect(captured[0]?.get()).toBe(1);
      touchesUp(inner, 1);
      expect(captured[0]?.get()).toBe(1);
      touchesUp(inner, 0);
      expect(captured[0]?.get()).toBe(0);
      expect(captured[0]?.get()).toBeGreaterThanOrEqual(0);
    });

    it("ignores state finalization after the last touch up", async () => {
      await render(
        <Pressable feedback="row" testID="outer">
          <Pressable feedback="control" testID="inner">
            <Probe />
          </Pressable>
        </Pressable>,
      );
      const inner = detectorOf("inner");
      touchDown(inner);
      touchDown(detectorOf("outer"));
      touchesUp(inner, 0);
      expect(captured[0]?.get()).toBe(0);
      stateChange(inner, 1, 2);
      expect(captured[0]?.get()).toBe(0);
      finalize(inner);
      expect(captured[0]?.get()).toBe(0);
      expect(captured[0]?.get()).toBeGreaterThanOrEqual(0);
    });

    it("releases the claim when the inner gesture is cancelled", async () => {
      await render(
        <Pressable feedback="row" testID="outer">
          <Pressable feedback="control" testID="inner">
            <Probe />
          </Pressable>
        </Pressable>,
      );
      const inner = detectorOf("inner");
      touchDown(inner);
      touchDown(detectorOf("outer"));
      expect(captured[0]?.get()).toBe(1);
      stateChange(inner, 3, 2);
      expect(captured[0]?.get()).toBe(0);
      expect(captured[0]?.get()).toBeGreaterThanOrEqual(0);
    });

    it("releases the claim when the inner gesture fails", async () => {
      await render(
        <Pressable feedback="row" testID="outer">
          <Pressable feedback="control" testID="inner">
            <Probe />
          </Pressable>
        </Pressable>,
      );
      const inner = detectorOf("inner");
      touchDown(inner);
      touchDown(detectorOf("outer"));
      expect(captured[0]?.get()).toBe(1);
      stateChange(inner, 1, 2);
      expect(captured[0]?.get()).toBe(0);
      expect(captured[0]?.get()).toBeGreaterThanOrEqual(0);
    });

    it("keeps the inner claim when the outer gesture is cancelled first", async () => {
      await render(
        <Pressable feedback="row" testID="outer">
          <Pressable feedback="control" testID="inner">
            <Probe />
          </Pressable>
        </Pressable>,
      );
      const inner = detectorOf("inner");
      const outer = detectorOf("outer");
      touchDown(inner);
      touchDown(outer);
      stateChange(outer, 3, 2);
      expect(captured[0]?.get()).toBe(1);
      finalize(inner);
      expect(captured[0]?.get()).toBe(0);
      finalize(inner);
      expect(captured[0]?.get()).toBe(0);
      expect(captured[0]?.get()).toBeGreaterThanOrEqual(0);
    });

    it("releases the claim when the pressed inner target unmounts", async () => {
      jest.useFakeTimers();
      try {
        const { rerender } = await render(ownershipTree(true));
        const inner = detectorOf("inner");
        touchDown(inner);
        touchDown(detectorOf("outer"));
        expect(captured[0]?.get()).toBe(1);
        await rerender(ownershipTree(false));
        await flushUi();
        expect(captured[0]?.get()).toBe(0);
        finalize(inner);
        expect(captured[0]?.get()).toBe(0);
        expect(captured[0]?.get()).toBeGreaterThanOrEqual(0);
      } finally {
        jest.useRealTimers();
      }
    });

    it("a disabled inner target never claims the touch", async () => {
      await render(
        <Pressable feedback="row" testID="outer">
          <Pressable feedback="control" testID="inner" disabled>
            <Probe />
          </Pressable>
        </Pressable>,
      );
      touchDown(detectorOf("inner"));
      touchDown(detectorOf("outer"));
      expect(captured[0]?.get()).toBe(0);
    });
  });
});
