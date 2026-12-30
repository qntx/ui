import { expect, it, jest } from "@jest/globals";
import { act, fireEvent, render, renderHook, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import type * as RNGH from "react-native-gesture-handler";
import { useNativeGesture, usePanGesture } from "react-native-gesture-handler";
import { createGestureController } from "react-native-gesture-handler/jest-utils";

import { ChipRow } from "../components/chip-row";
import { Audio } from "../primitives/audio";
import { ScrollView } from "../primitives/scroll-view";
import { Sheet } from "../primitives/sheet";
import { Slider } from "../primitives/slider";
import { UiProvider } from "../provider/ui-provider";
import { testMedia } from "../testing/brands";
import { GestureBoundary } from "./gesture-boundary";

const mockSeek = jest.fn();
jest.mock("expo-audio", () => ({
  useAudioPlayer: () => ({ seekTo: mockSeek }),
  useAudioPlayerStatus: () => ({
    isLoaded: true,
    duration: 100,
    currentTime: 0,
    playing: false,
    error: null,
  }),
}));

// Keep RNGH's relation compiler and event dispatch; observe the gestures passed to its detectors.
jest.mock("react-native-gesture-handler", () => {
  const actual = jest.requireActual<typeof RNGH>("react-native-gesture-handler");
  return {
    GestureDetector: actual.GestureDetector,
    useExclusiveGestures: actual.useExclusiveGestures,
    useTapGesture: actual.useTapGesture,
    useManualGesture: actual.useManualGesture,
    usePanGesture: jest.fn(actual.usePanGesture),
    useNativeGesture: jest.fn(actual.useNativeGesture),
  };
});

function latest<T>(
  results: ReadonlyArray<{ type: "return"; value: T } | { type: "throw" | "incomplete" }>,
): T {
  const result = results.at(-1);
  if (result?.type !== "return") {
    throw new Error("Missing gesture");
  }
  return result.value;
}

// RNGH Jest dispatches one handler at a time. Resolve pending parents using the tags
// compiled for native, not the props the test sent to the boundary.
function compete(
  claim: RNGH.NativeGesture | RNGH.PanGesture,
  ...parents: Array<RNGH.NativeGesture | RNGH.PanGesture>
): void {
  for (const parent of parents) {
    const candidate = createGestureController(parent);
    candidate.begin();
    if (claim.gestureRelations.blocksHandlers.includes(parent.handlerTag)) {
      candidate.fail();
    } else {
      candidate.activate();
      candidate.end();
    }
  }
}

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
      <GestureBoundary pan={pan}>
        <GestureBoundary pager={pager}>
          <ScrollView>{children}</ScrollView>
        </GestureBoundary>
      </GestureBoundary>
    </UiProvider>
  );
  jest.mocked(useNativeGesture).mockClear();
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
  const strips = jest.mocked(useNativeGesture).mock.results;
  expect(strips).toHaveLength(1);
  const strip = latest<RNGH.NativeGesture>(strips);
  expect(strip.config.block).toBe(pan);
  expect(strip.gestureRelations.blocksHandlers).toStrictEqual([pan.handlerTag]);
  const drag = createGestureController(strip);
  drag.begin();
  drag.activate();
  compete(strip, pan);
  drag.end();
  expect(pans).not.toHaveBeenCalled();

  const commit = jest.fn();
  const release = jest.fn();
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
      onScrubEnd={release}
    />
  );
  const audio = <Audio testID="audio" src={testMedia("file:///clip.m4a")} />;
  for (const [control, id, done] of [
    [slider, "direct", commit],
    [audio, "audio-seek", mockSeek],
  ] as const) {
    await view.rerender(page(control));
    await fireEvent(screen.getByTestId(id), "layout", { nativeEvent: { layout: { width: 100 } } });
    const scrub = latest<RNGH.PanGesture>(jest.mocked(usePanGesture).mock.results);
    expect(scrub.gestureRelations.blocksHandlers).toStrictEqual([pan.handlerTag, pager.handlerTag]);
    expect(scrub.config.block).toContain(pan);
    expect(scrub.config.block).toContain(pager);
    expect(scrub.config).toMatchObject({
      activeOffsetXStart: -4,
      activeOffsetXEnd: 4,
      failOffsetYStart: -12,
      failOffsetYEnd: 12,
    });
    const finger = createGestureController(scrub);
    await act(() => {
      finger.begin();
      finger.activate({ x: 10 });
      compete(scrub, pan, pager);
      finger.update({ x: 33 });
      finger.end({ x: 70 });
    });
    expect(done).toHaveBeenCalledTimes(1);
    expect(done).toHaveBeenCalledWith(70);
    done.mockClear();
    await act(() => {
      finger.begin();
      finger.activate({ x: 10 });
      compete(scrub, pan, pager);
      finger.update({ x: 50 });
      finger.cancel({ x: 60 });
    });
    expect(done).not.toHaveBeenCalled();
    expect(pans).not.toHaveBeenCalled();
    expect(pages).not.toHaveBeenCalled();
    await act(() => {
      finger.begin();
      const vertical = createGestureController(pager);
      vertical.begin();
      finger.fail({ translationY: 13 });
      vertical.activate();
      vertical.end();
    });
    expect(pages).toHaveBeenCalledTimes(1);
    pages.mockClear();
  }
  expect(release).toHaveBeenCalledTimes(3);
  await view.rerender(
    page(
      <Sheet open title="Panel" onOpenChange={jest.fn()}>
        {slider}
      </Sheet>,
    ),
  );
  const isolated = latest<RNGH.PanGesture>(jest.mocked(usePanGesture).mock.results);
  expect(isolated.gestureRelations.blocksHandlers).toStrictEqual([]);
  compete(isolated, pan, pager);
  expect(pans).toHaveBeenCalledTimes(1);
  expect(pages).toHaveBeenCalledTimes(1);
  await view.unmount();
  for (const wrong of [{ pan: pager }, { pager: pan }, { pan: { type: "PanGestureHandler" } }]) {
    await expect(render(<GestureBoundary {...wrong}>{slider}</GestureBoundary>)).rejects.toThrow(
      new TypeError("Invalid gesture relation"),
    );
  }
});
