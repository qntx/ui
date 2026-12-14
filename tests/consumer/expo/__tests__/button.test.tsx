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

import { Button } from "@qntx/ui";

test("renders a packed qntx Button", async () => {
  await render(
    <GestureHandlerRootView>
      <Button label="Packed native button" testID="packed-button" />
    </GestureHandlerRootView>,
  );
  expect(screen.getByTestId("packed-button")).toBeTruthy();
  expect(screen.getByText("Packed native button")).toBeTruthy();
});
