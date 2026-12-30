import { expect, it, jest } from "@jest/globals";
import { act, fireEvent, render, renderHook, screen } from "@testing-library/react-native";
import type * as ReactModule from "react";
import type { ReactNode } from "react";
import { View } from "react-native";
import type * as RNGH from "react-native-gesture-handler";
import {
  GestureDetector,
  State,
  useNativeGesture,
  usePanGesture,
} from "react-native-gesture-handler";

import { ChipRow } from "../components/chip-row";
import { Audio } from "../primitives/audio";
import { ScrollView } from "../primitives/scroll-view";
import { Sheet } from "../primitives/sheet";
import { Slider } from "../primitives/slider";
import { UiProvider } from "../provider/ui-provider";
import { testMedia } from "../testing/brands";
import { GestureBoundary } from "./gesture-boundary";

const mockSeek = jest.fn();
let mockPlaybackTick: (time: number) => void;
jest.mock("expo-audio", () => ({
  useAudioPlayer: () => ({ seekTo: mockSeek }),
  useAudioPlayerStatus: () => {
    const { useState } = jest.requireActual<typeof ReactModule>("react");
    const [currentTime, tick] = useState(0);
    mockPlaybackTick = tick;
    return { isLoaded: true, duration: 100, currentTime, playing: false, error: null };
  },
}));

jest.mock("react-native-gesture-handler", () => {
  const actual = jest.requireActual<typeof RNGH>("react-native-gesture-handler");
  return {
    State: actual.State,
    GestureDetector: jest.fn(actual.GestureDetector),
    useExclusiveGestures: actual.useExclusiveGestures,
    useTapGesture: actual.useTapGesture,
    useManualGesture: actual.useManualGesture,
    usePanGesture: actual.usePanGesture,
    useNativeGesture: actual.useNativeGesture,
  };
});

// The Jest host exposes tags and dispatch, not the compiled relation graph. Match the
// nearest mounted detector by its actual callback, including the exclusive pan/tap pair.
function attached(
  id: string,
  kind: "NativeViewGestureHandler" | "PanGestureHandler",
  enabled = true,
) {
  let node = screen.getByTestId(id).parent;
  while (node !== null && !Array.isArray(node.props["handlerTags"])) {
    node = node.parent;
  }
  const dispatch = node?.props["onGestureHandlerStateChange"];
  if (typeof dispatch !== "function") {
    throw new TypeError(`Missing detector for ${id}`);
  }
  const detector = jest
    .mocked(GestureDetector)
    .mock.calls.findLast(
      ([{ gesture }]) =>
        "detectorCallbacks" in gesture && gesture.detectorCallbacks.jsEventHandler === dispatch,
    )?.[0].gesture;
  if (!detector || !("detectorCallbacks" in detector)) {
    throw new Error(`Missing attachment for ${id}`);
  }
  const gestures = "gestures" in detector ? detector.gestures : [detector];
  const gesture = gestures.find((candidate) => candidate.type === kind);
  if (!gesture || !("handlerTag" in gesture)) {
    throw new Error(`Missing ${kind} for ${id}`);
  }
  expect(node?.props["handlerTags"]).toContain(gesture.handlerTag);
  expect(node?.props["onGestureHandlerEvent"]).toBe(dispatch);
  expect(gesture.config.enabled ?? true).toBe(enabled);
  // createGestureController looks up the single hook by tag, bypassing the composed
  // detector. Send native transitions to the mounted host instead.
  const { handlerTag } = gesture;
  const change = (oldState: number, state: number, handlerData: object = {}) => {
    dispatch({ handlerTag, oldState, state, handlerData });
  };
  return {
    gesture,
    events: {
      begin: () => change(State.UNDETERMINED, State.BEGAN),
      activate: (data?: object) => change(State.BEGAN, State.ACTIVE, data),
      update: (handlerData: object) => dispatch({ handlerTag, state: State.ACTIVE, handlerData }),
      end: (data?: object) => change(State.ACTIVE, State.END, data),
      cancel: (data: object) => change(State.ACTIVE, State.CANCELLED, data),
      fail: (data: object) => change(State.BEGAN, State.FAILED, data),
    },
  };
}

it("releases the host pan when a row becomes vertical", async () => {
  const { result } = await renderHook(() => usePanGesture({}));
  const page = (horizontal: boolean) => (
    <GestureBoundary pan={result.current}>
      <ScrollView testID="row" horizontal={horizontal} />
    </GestureBoundary>
  );
  const view = await render(page(true));
  const { handlerTag } = attached("row", "NativeViewGestureHandler").gesture;
  for (const [horizontal, blocks] of [
    [false, []],
    [true, [result.current.handlerTag]],
  ] as const) {
    await view.rerender(page(horizontal));
    const { gesture } = attached("row", "NativeViewGestureHandler", horizontal);
    expect(gesture.handlerTag).toBe(handlerTag);
    expect(gesture.gestureRelations.blocksHandlers).toStrictEqual(blocks);
  }
});

it("previews the same step again after a cancelled scrub", async () => {
  const change = jest.fn();
  const commit = jest.fn();
  await render(
    <Slider
      variant="scrubber"
      value={0}
      min={0}
      max={100}
      label="Seek"
      testID="seek"
      onValueChange={change}
      onValueCommit={commit}
    />,
  );
  await fireEvent(screen.getByTestId("seek"), "layout", {
    nativeEvent: { layout: { width: 100 } },
  });
  const { events } = attached("seek", "PanGestureHandler");
  for (const x of [10, 50, 90]) {
    for (const attempt of [1, 2]) {
      await act(() => {
        events.begin();
        events.activate({ x });
        events.update({ x });
        events.update({ x });
        events.cancel({ x });
      });
      expect(change).toHaveBeenCalledTimes(attempt);
      expect(change).toHaveBeenLastCalledWith(x);
      expect(commit).not.toHaveBeenCalled();
    }
    change.mockClear();
  }
});

it("only the claimed drag wins", async () => {
  const pans = jest.fn();
  const pages = jest.fn();
  const { result } = await renderHook(() => ({
    pan: usePanGesture({ onActivate: pans }),
    pager: useNativeGesture({ onActivate: pages }),
  }));
  const { pan, pager } = result.current;
  const page = (children: ReactNode) => (
    <UiProvider>
      <GestureDetector gesture={pan}>
        <View testID="parent">
          <GestureDetector gesture={pager}>
            <View testID="pager">
              <GestureBoundary pan={pan}>
                <GestureBoundary pager={pager}>
                  <ScrollView>{children}</ScrollView>
                </GestureBoundary>
              </GestureBoundary>
            </View>
          </GestureDetector>
        </View>
      </GestureDetector>
    </UiProvider>
  );
  const view = await render(
    page(
      <ChipRow
        testID="chips"
        options={[{ key: "a", label: "A" }]}
        value="a"
        onChange={jest.fn()}
      />,
    ),
  );
  const parent = attached("parent", "PanGestureHandler");
  const vertical = attached("pager", "NativeViewGestureHandler");
  expect(parent.gesture).toBe(pan);
  expect(vertical.gesture).toBe(pager);
  expect(() => attached("parent", "NativeViewGestureHandler")).toThrow(
    "Missing NativeViewGestureHandler",
  );
  const strip = attached("chips", "NativeViewGestureHandler");
  expect(strip.gesture.config.block).toBe(pan);
  expect(strip.gesture.gestureRelations.blocksHandlers).toStrictEqual([pan.handlerTag]);
  strip.events.begin();
  strip.events.activate();
  strip.events.end();
  expect(pans).not.toHaveBeenCalled();

  const commit = jest.fn();
  const release = jest.fn();
  const start = jest.fn();
  const slider = (
    <Slider
      variant="scrubber"
      value={0}
      min={0}
      max={100}
      label="Seek"
      testID="direct"
      onValueChange={jest.fn()}
      onValueCommit={commit}
      onScrubStart={start}
      onScrubEnd={release}
    />
  );
  const audio = <Audio testID="audio" src={testMedia("file:///clip.m4a")} />;
  for (const [control, id, done, preview, released, yielded] of [
    [
      slider,
      "direct",
      commit,
      () => {
        expect(start).toHaveBeenCalledTimes(2);
        expect(release).toHaveBeenCalledTimes(1);
      },
      () => {
        expect(release).toHaveBeenCalledTimes(2);
      },
      () => {
        expect(release).toHaveBeenCalledTimes(3);
      },
    ],
    [
      audio,
      "audio-seek",
      mockSeek,
      () => {
        expect(screen.getByTestId("audio-time")).toHaveTextContent("0:50 / 1:40");
      },
      async () => {
        expect(screen.getByTestId("audio-time")).toHaveTextContent("0:00 / 1:40");
        await act(() => mockPlaybackTick(7));
        expect(screen.getByTestId("audio-time")).toHaveTextContent("0:07 / 1:40");
      },
      () => {
        expect(screen.getByTestId("audio-time")).toHaveTextContent("0:07 / 1:40");
      },
    ],
  ] as const) {
    await view.rerender(page(control));
    await fireEvent(screen.getByTestId(id), "layout", { nativeEvent: { layout: { width: 100 } } });
    const { gesture: scrub, events: finger } = attached(id, "PanGestureHandler");
    expect(scrub.gestureRelations.blocksHandlers).toStrictEqual([pan.handlerTag, pager.handlerTag]);
    expect(scrub.config.block).toContain(pan);
    expect(scrub.config.block).toContain(pager);
    expect(scrub.config).toMatchObject({
      activeOffsetXStart: -4,
      activeOffsetXEnd: 4,
      failOffsetYStart: -12,
      failOffsetYEnd: 12,
    });
    await act(() => {
      finger.begin();
      finger.activate({ x: 10 });
      finger.update({ x: 33 });
      finger.end({ x: 70 });
    });
    expect(done).toHaveBeenCalledTimes(1);
    expect(done).toHaveBeenCalledWith(70);
    done.mockClear();
    await act(() => {
      finger.begin();
      finger.activate({ x: 10 });
      finger.update({ x: 50 });
    });
    preview();
    await act(() => {
      finger.cancel({ x: 60 });
    });
    expect(done).not.toHaveBeenCalled();
    await released();
    expect(pans).not.toHaveBeenCalled();
    expect(pages).not.toHaveBeenCalled();
    // RNGH Jest delivers native transitions, not recognition. Verify the yield and
    // finalization before delivering the next swipe to the mounted pager.
    const next = attached(id, "PanGestureHandler");
    expect(next.gesture.handlerTag).toBe(scrub.handlerTag);
    vertical.events.begin();
    await act(() => {
      next.events.begin();
      next.events.fail({ translationY: 13 });
    });
    expect(done).not.toHaveBeenCalled();
    yielded();
    vertical.events.activate();
    vertical.events.end();
    expect(pages).toHaveBeenCalledTimes(1);
    pages.mockClear();
  }
  await view.rerender(
    page(
      <Sheet open title="Panel" onOpenChange={jest.fn()}>
        {slider}
      </Sheet>,
    ),
  );
  const isolated = attached("direct", "PanGestureHandler");
  expect(isolated.gesture.gestureRelations.blocksHandlers).toStrictEqual([]);
  parent.events.begin();
  parent.events.activate();
  parent.events.end();
  expect(pans).toHaveBeenCalledTimes(1);
  await view.unmount();
  for (const wrong of [
    { pan: pager },
    { pager: pan },
    { pan: { type: "PanGestureHandler" } },
    { pan: { type: "PanGestureHandler", handlerTag: 0 } },
    { pager: { type: "NativeViewGestureHandler", handlerTag: -1 } },
    { pan: { type: pan.type, handlerTag: pan.handlerTag, handlerTags: [pager.handlerTag] } },
  ]) {
    await expect(render(<GestureBoundary {...wrong}>{slider}</GestureBoundary>)).rejects.toThrow(
      new TypeError("Invalid gesture relation"),
    );
  }
});
