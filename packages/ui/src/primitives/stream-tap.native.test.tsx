import { describe, expect, it, jest } from "@jest/globals";
import { render, screen, waitFor } from "@testing-library/react-native";
import type { ReactElement, ReactNode } from "react";
import type * as ReactModule from "react";
import type * as RNModule from "react-native";

import { StreamTap } from "./stream-tap";

type TapConfig = {
  numberOfTaps?: number;
  onActivate?: (event: { x: number; y: number }) => void;
};

const taps: TapConfig[] = [];

jest.mock("react-native-gesture-handler", () => {
  const React = jest.requireActual<typeof ReactModule>("react");
  const { View } = jest.requireActual<typeof RNModule>("react-native");
  return {
    GestureHandlerRootView: ({ children }: { children: ReactNode }): ReactElement =>
      React.createElement(View, null, children),
    GestureDetector: ({ children }: { children: ReactNode }): ReactElement =>
      React.createElement(View, null, children),
    useExclusiveGestures: (double: unknown, single: unknown) => ({ double, single }),
    useManualGesture: () => ({}),
    useTapGesture: (config: TapConfig): TapConfig => {
      taps.push(config);
      return config;
    },
  };
});

describe("StreamTap (native)", () => {
  it("renders the surface children", async () => {
    taps.length = 0;
    await render(
      <StreamTap testID="layer" onSingleTap={() => undefined} onDoubleTap={() => undefined}>
        <></>
      </StreamTap>,
    );
    expect(screen.getByTestId("layer")).toBeOnTheScreen();
  });

  it("wires a single tap and a double tap as an exclusive pair", async () => {
    taps.length = 0;
    await render(
      <StreamTap onSingleTap={() => undefined} onDoubleTap={() => undefined}>
        <></>
      </StreamTap>,
    );
    expect(taps).toHaveLength(2);
    expect(taps[0]?.numberOfTaps).toBeUndefined();
    expect(taps[1]?.numberOfTaps).toBe(2);
  });

  it("fires the single-tap callback on activation", async () => {
    taps.length = 0;
    const onSingleTap = jest.fn();
    const onDoubleTap = jest.fn();
    await render(
      <StreamTap onSingleTap={onSingleTap} onDoubleTap={onDoubleTap}>
        <></>
      </StreamTap>,
    );
    taps[0]!.onActivate!({ x: 0, y: 0 });
    await waitFor(() => {
      expect(onSingleTap).toHaveBeenCalledTimes(1);
    });
    expect(onDoubleTap).not.toHaveBeenCalled();
  });

  it("fires the double-tap callback with the tap point", async () => {
    taps.length = 0;
    const onSingleTap = jest.fn();
    const onDoubleTap = jest.fn();
    await render(
      <StreamTap onSingleTap={onSingleTap} onDoubleTap={onDoubleTap}>
        <></>
      </StreamTap>,
    );
    taps[1]!.onActivate!({ x: 120, y: 340 });
    await waitFor(() => {
      expect(onDoubleTap).toHaveBeenCalledWith({ x: 120, y: 340 });
    });
    expect(onSingleTap).not.toHaveBeenCalled();
  });
});
