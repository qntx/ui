import { render, screen } from "@testing-library/react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

jest.mock("react-native-reanimated", () => {
  const ReactNative = jest.requireActual("react-native");
  const chain = {
    duration: () => chain,
    reduceMotion: () => chain,
  };
  return {
    __esModule: true,
    default: {
      View: ReactNative.View,
      ScrollView: ReactNative.ScrollView,
      Text: ReactNative.Text,
      Image: ReactNative.Image,
      createAnimatedComponent: (component) => component,
    },
    Easing: {
      bezier: () => (value) => value,
      cubic: (value) => value,
      linear: (value) => value,
      out: (easing) => easing,
    },
    FadeIn: chain,
    FadeOut: chain,
    ReduceMotion: { Never: "never", System: "system" },
    isSharedValue: () => false,
    useAnimatedReaction: () => undefined,
    useAnimatedScrollHandler: () => () => undefined,
    useAnimatedStyle: (updater) => updater(),
    useReducedMotion: () => false,
    useSharedValue: (initial) => {
      let value = initial;
      return {
        get: () => value,
        set: (next) => {
          value = next;
        },
      };
    },
    withDelay: (_delay, value) => value,
    withRepeat: (value) => value,
    withSpring: (value) => value,
    withTiming: (value) => value,
  };
});

import { Button, Switch } from "@qntx/ui";
import { colors } from "@qntx/ui-tokens";

test("renders a packed qntx Button", async () => {
  await render(
    <GestureHandlerRootView>
      <Button label="Packed native button" testID="packed-button" />
    </GestureHandlerRootView>,
  );
  expect(screen.getByTestId("packed-button")).toBeTruthy();
  expect(screen.getByText("Packed native button")).toBeTruthy();
});

test("resolves Switch colours through the published uniwind mock", async () => {
  await render(
    <GestureHandlerRootView>
      <Switch value onValueChange={() => undefined} testID="packed-switch" />
    </GestureHandlerRootView>,
  );
  // React Native's Switch destructures trackColor/thumbColor into the host element's
  // onTintColor/tintColor/thumbTintColor props.
  const host = screen.getByTestId("packed-switch");
  expect(host.props.onTintColor).toBe(colors.light.accent);
  expect(host.props.tintColor).toBe(colors.light.lineStrong);
  expect(host.props.thumbTintColor).toBe(colors.light.onScrim);
});
