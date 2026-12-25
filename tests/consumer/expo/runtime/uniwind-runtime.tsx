import { render, screen, cleanup } from "@testing-library/react-native";
import { Platform, StyleSheet } from "react-native";
import { Uniwind } from "uniwind";

import { App } from "../src/App";
import { packedUniwindFactories } from "./packed-uniwind";

const originalOS = Platform.OS;
describe.each(["iOS", "Android"] as const)("%s packed Uniwind", (platform) => {
  const ios = platform === "iOS";
  beforeEach(() => {
    jest.useFakeTimers();
    Platform.OS = ios ? "ios" : "android";
    // oxlint-disable-next-line eslint/no-new-func, typescript/no-implied-eval -- execute the local Metro build with Uniwind's own runtime.
    const factory = new Function(`return (${packedUniwindFactories[platform]});`)();
    Uniwind.__reinit(factory, ["light", "dark"]);
  });
  afterEach(async () => {
    await cleanup();
    Platform.OS = originalOS;
    jest.useRealTimers();
  });

  describe.each(["light", "dark"] as const)("%s", (theme) => {
    const light = theme === "light";
    test("uses platform type on native hosts", async () => {
      await render(<App theme={theme} />);
      for (const id of ["consumer-body", "consumer-reading"]) {
        expect(screen.getByTestId(id)).toHaveStyle({
          fontSize: ios ? 17 : 16,
          lineHeight: ios ? 22 : 24,
        });
      }
      expect(screen.getByTestId("consumer-amount")).toHaveStyle({
        fontSize: ios ? 44 : 48,
        lineHeight: ios ? 52 : 56,
        fontWeight: 700,
      });
      const amount = StyleSheet.flatten(screen.getByTestId("consumer-amount").props.style);
      expect(amount.letterSpacing).toBeCloseTo(ios ? -0.88 : -0.96, 6);
    });

    test("consumer theme reaches every surface", async () => {
      await render(<App theme={theme} accent="copper" />);
      expect(screen.getByTestId("consumer-canvas")).toHaveStyle({
        backgroundColor: light ? "#f5f1ea" : "#0d120f",
      });
      expect(screen.getByTestId("consumer-native-product-surface")).toHaveStyle({
        backgroundColor: light ? "#f0eaff" : "#241647",
        borderRadius: 18,
      });
      expect(screen.getByTestId("consumer-native-product-text")).toHaveStyle({
        color: light ? "#5936b8" : "#c7b8ff",
        fontFamily: ios ? "Helvetica Neue" : "sans-serif-medium",
      });
      expect(screen.getByTestId("consumer-native-accent-probe")).toHaveStyle({
        backgroundColor: light ? "#8a4b16" : "#f2a35e",
      });
    });
  });
});
