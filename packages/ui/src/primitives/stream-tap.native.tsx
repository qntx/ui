import type { ReactElement } from "react";
import { StyleSheet, View as RNView } from "react-native";
import { GestureDetector, useExclusiveGestures, useTapGesture } from "react-native-gesture-handler";
import { scheduleOnRN } from "react-native-worklets";

import type { StreamTapProps } from "./stream-tap.types";

/**
 * The video surface's tap layer, recognized on the UI thread: a tap toggles the chrome, a double
 * tap likes at the tap point in stage coordinates. `runOnJS(false)` keeps recognition off the JS
 * responder path — the layer never claims touches, so the pager's scroll and the top bar's buttons
 * are unaffected — and the callbacks hop to JS only for the state writes. The double tap wins the
 * exclusive pair, so a single waits out one tap window before firing. The layer spans the whole
 * stage on both platforms: it renders beneath the overlay chrome, so the top bar's buttons win the
 * hit test without an inset carve-out.
 */
export function StreamTap({
  onSingleTap,
  onDoubleTap,
  children,
  testID,
}: StreamTapProps): ReactElement {
  // Android's TapGestureHandler has no default travel limit — without `maxDistance` a sub-300ms
  // fling activates a tap (iOS inherits UITapGestureRecognizer's 10pt allowableMovement instead).
  const single = useTapGesture({
    runOnJS: false,
    maxDuration: 300,
    maxDistance: 10,
    onActivate: () => {
      "worklet";
      scheduleOnRN(onSingleTap);
    },
  });
  const double = useTapGesture({
    runOnJS: false,
    numberOfTaps: 2,
    maxDuration: 300,
    maxDelay: 300,
    maxDistance: 10,
    onActivate: (event) => {
      "worklet";
      scheduleOnRN(onDoubleTap, { x: event.x, y: event.y });
    },
  });
  const taps = useExclusiveGestures(double, single);
  return (
    <GestureDetector gesture={taps}>
      <RNView collapsable={false} testID={testID} style={StyleSheet.absoluteFill}>
        {children}
      </RNView>
    </GestureDetector>
  );
}
