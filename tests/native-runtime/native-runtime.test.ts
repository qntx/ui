import { PNG } from "pngjs";
import { describe, expect, it } from "vite-plus/test";

import { findLogErrors } from "./log-scan.ts";
import { fatalRedShare, isErrorScreen } from "./redbox.ts";
import { parseRuntimeState } from "./states.ts";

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

  it("does not match benign error-shaped words", () => {
    expect(
      findLogErrors(["0 errors", "Errors", "JSError.cpp", "RCTErrorInfo"].join("\n")),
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

describe("parseRuntimeState", () => {
  it("parses every runtime deep link", () => {
    expect(parseRuntimeState("qntxfixture://runtime/screen")).toBe("screen");
    expect(parseRuntimeState("qntxfixture://runtime/sheet-open")).toBe("sheet-open");
  });

  it("ignores other urls and null", () => {
    expect(parseRuntimeState(null)).toBeUndefined();
    expect(parseRuntimeState("qntxfixture://runtime/unknown")).toBeUndefined();
    expect(parseRuntimeState("exp://192.168.1.1:8096")).toBeUndefined();
    expect(parseRuntimeState("qntxfixture://other/pressable")).toBeUndefined();
  });
});
