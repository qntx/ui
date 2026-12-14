import { render, screen } from "@testing-library/react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

// Metro rewrites react-native's core components to uniwind wrappers in the app; jest-expo does
// not run that resolver, so wrap the one host component this test inspects with the packed mock.
jest.mock("react-native", () => {
  const actual = jest.requireActual("react-native");
  const { withUniwind } = jest.requireActual("@qntx/ui/testing/uniwind");
  return Object.create(actual, {
    Pressable: { value: withUniwind(actual.Pressable), enumerable: true, writable: true },
  });
});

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

test("resolves the danger Button background through the published uniwind mock", async () => {
  await render(
    <GestureHandlerRootView>
      <Button label="Delete" variant="danger" testID="danger-button" />
    </GestureHandlerRootView>,
  );
  expect(screen.getByTestId("danger-button")).toHaveStyle({
    backgroundColor: colors.light.dangerFill,
  });
});
