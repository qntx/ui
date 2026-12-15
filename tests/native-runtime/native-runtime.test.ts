import { PNG } from "pngjs";
import { describe, expect, it } from "vite-plus/test";

import { findLogErrors } from "./log-scan.ts";
import { fatalRedShare, isErrorScreen } from "./redbox.ts";
import { chooseSimulatorPlan } from "./simulator.ts";
import type { SimctlList } from "./simulator.ts";

const solidPng = (r: number, g: number, b: number, width = 8, height = 8): PNG => {
  const png = new PNG({ width, height });
  for (let index = 0; index < width * height; index++) {
    const offset = index * 4;
    png.data[offset] = r;
    png.data[offset + 1] = g;
    png.data[offset + 2] = b;
    png.data[offset + 3] = 255;
  }
  return png;
};

describe("findLogErrors", () => {
  it("passes a clean Metro log", () => {
    expect(
      findLogErrors("Metro waiting on exp://192.168.1.1:8096\nLogs for your project\n"),
    ).toStrictEqual([]);
  });

  it("flags React Native error markers", () => {
    const log = [
      "INFO  javascripty",
      "ERROR  TypeError: undefined is not an object",
      "Invariant Violation: TurboModuleRegistry",
      "Unable to resolve module ./missing",
      "ReferenceError: something",
      "WARN  harmless warning",
    ].join("\n");
    const errors = findLogErrors(log);
    expect(errors).toHaveLength(4);
    expect(errors[0]).toContain("ERROR");
  });

  it("flags real Metro Uniwind and gesture-root error lines", () => {
    const log = [
      "| \u001B[91mUniwind Error [Functions Processor] - Invalid calc, you can't mix % with other units\u001B[0m",
      " ERROR  [Error: GestureDetector must be used as a descendant of GestureHandlerRootView. Otherwise the gestures will not be recognized. See https://docs.swmansion.com/react-native-gesture-handler/docs/fundamentals/installation for more details.]",
    ].join("\n");
    expect(findLogErrors(log)).toHaveLength(2);
  });

  it("does not match benign error-shaped words or xcodebuild variable names", () => {
    expect(
      findLogErrors(
        [
          "0 errors",
          "Errors",
          "JSError.cpp",
          "RCTErrorInfo",
          String.raw`export CLANG_WARN_DIRECT_OBJC_ISA_USAGE\=YES_ERROR`,
          String.raw`export GCC_TREAT_WARNINGS_AS_ERRORS\=NO`,
          "- (void)task didCompleteWithError:(NSError *)error;",
        ].join("\n"),
      ),
    ).toStrictEqual([]);
  });
});

describe("isErrorScreen", () => {
  it("passes a plain screen", () => {
    expect(isErrorScreen(solidPng(255, 255, 255))).toBe(false);
    expect(fatalRedShare(solidPng(245, 245, 245))).toBe(0);
  });

  it("fails a LogBox-red screen", () => {
    expect(isErrorScreen(solidPng(243, 83, 105))).toBe(true);
  });

  it("passes when only a sliver of red is present", () => {
    const png = solidPng(255, 255, 255, 100, 100);
    const offset = 0;
    png.data[offset] = 243;
    png.data[offset + 1] = 83;
    png.data[offset + 2] = 105;
    expect(isErrorScreen(png)).toBe(false);
  });
});

const simctlFixture = (): SimctlList => ({
  devices: {
    "com.apple.CoreSimulator.SimRuntime.iOS-26-0": [
      { udid: "other", name: "iPhone 17", state: "Booted", isAvailable: true },
    ],
  },
  runtimes: [
    {
      identifier: "com.apple.CoreSimulator.SimRuntime.iOS-25-0",
      name: "iOS 25.0",
      version: "25.0",
      isAvailable: true,
      supportedDeviceTypes: [
        {
          identifier: "com.apple.CoreSimulator.SimDeviceType.iPhone-16",
          name: "iPhone 16",
          productFamily: "iPhone",
        },
      ],
    },
    {
      identifier: "com.apple.CoreSimulator.SimRuntime.iOS-26-0",
      name: "iOS 26.0",
      version: "26.0",
      isAvailable: true,
      supportedDeviceTypes: [
        {
          identifier: "com.apple.CoreSimulator.SimDeviceType.iPhone-17",
          name: "iPhone 17",
          productFamily: "iPhone",
        },
      ],
    },
    {
      identifier: "com.apple.CoreSimulator.SimRuntime.watchOS-26-0",
      name: "watchOS 26.0",
      version: "26.0",
      isAvailable: true,
      supportedDeviceTypes: [],
    },
  ],
});

describe("chooseSimulatorPlan", () => {
  it("creates the harness simulator on the newest iOS runtime", () => {
    expect(chooseSimulatorPlan(simctlFixture())).toStrictEqual({
      action: "create",
      name: "qntx-ui-runtime",
      deviceType: "com.apple.CoreSimulator.SimDeviceType.iPhone-17",
      deviceTypeName: "iPhone 17",
      runtime: "com.apple.CoreSimulator.SimRuntime.iOS-26-0",
      runtimeName: "iOS 26.0",
    });
  });

  it("reuses an existing harness simulator without touching other booted devices", () => {
    const list = simctlFixture();
    list.devices["com.apple.CoreSimulator.SimRuntime.iOS-26-0"]!.push({
      udid: "owned",
      name: "qntx-ui-runtime",
      state: "Shutdown",
      isAvailable: true,
    });
    expect(chooseSimulatorPlan(list)).toStrictEqual({
      action: "use",
      udid: "owned",
      name: "qntx-ui-runtime",
    });
  });

  it("uses a valid UDID override", () => {
    expect(chooseSimulatorPlan(simctlFixture(), "other")).toStrictEqual({
      action: "use",
      udid: "other",
      name: "iPhone 17",
    });
  });

  it("rejects an unknown UDID override", () => {
    expect(() => chooseSimulatorPlan(simctlFixture(), "missing")).toThrow(
      "QNTX_UI_SIMULATOR_UDID missing is not a known simulator",
    );
  });
});
