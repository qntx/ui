import { render, screen } from "@testing-library/react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useResolveClassNames } from "uniwind";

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

import { Button as BarrelButton, Switch, toast } from "@qntx/ui";
import { Button } from "@qntx/ui/button";
import { getToasts } from "@qntx/ui/testing/toast";
import { createUniwindMock } from "@qntx/ui/testing/uniwind";

import { App } from "../src/App";
import { colors } from "../src/generated/theme";

test("Button subpath isolation", async () => {
  expect(Button).toBe(BarrelButton);
  await render(
    <GestureHandlerRootView>
      <Button label="Isolated Button" />
    </GestureHandlerRootView>,
  );
  expect(screen.getByText("Isolated Button")).toBeTruthy();
});

test("renders the consumer screen through the fixture app root", async () => {
  jest.useFakeTimers();
  const rendered = await render(<App />);
  expect(screen.getByText("Expo consumer screen")).toBeTruthy();
  expect(screen.getByText("Native consumer button")).toBeTruthy();
  expect(screen.getByText("Pressable native control")).toBeTruthy();
  expect(screen.getByText("Context menu target")).toBeTruthy();
  rendered.unmount();
  jest.useRealTimers();
});

test("resolves Switch colours through the published uniwind mock", async () => {
  await render(<Switch value onValueChange={() => undefined} testID="packed-switch" />);
  // React Native's Switch destructures trackColor/thumbColor into the host element's
  // onTintColor/tintColor/thumbTintColor props.
  const host = screen.getByTestId("packed-switch");
  expect(host.props.onTintColor).toBe(colors.native.light["accent.solid"]);
  expect(host.props.tintColor).toBe(colors.native.light["border.strong"]);
  expect(host.props.thumbTintColor).toBe(colors.native.light["onScrim"]);
});

test("resolves consumer extension colours through the published uniwind mock factory", () => {
  const mock = createUniwindMock({ product: "#123456" });
  expect(mock.useResolveClassNames("bg-product text-line")).toStrictEqual({
    backgroundColor: "#123456",
    color: colors.native.light["border.subtle"],
  });
});

test("consumer theme reaches every surface", async () => {
  jest.useFakeTimers();
  const rendered = await render(<App />);
  expect(screen.getByTestId("consumer-native-product-surface")).toBeTruthy();
  expect(useResolveClassNames("bg-product-fill text-product")).toStrictEqual({
    backgroundColor: "#F0EAFF",
    color: "#5936B8",
  });
  rendered.unmount();
  jest.useRealTimers();
});

test("enumerates native toasts through the testing export", () => {
  const id = toast.show({ message: "Consumer toast" });
  expect(getToasts().map((entry) => entry.message)).toContain("Consumer toast");
  toast.dismiss(id);
  expect(getToasts()).toHaveLength(0);
});
