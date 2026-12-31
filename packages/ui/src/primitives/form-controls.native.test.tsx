import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { Platform } from "react-native";

import type * as UniwindModule from "../../testing/uniwind";
import { createUniwindMock } from "../../testing/uniwind";
import { haptics } from "../platform/haptics";
import { Checkbox } from "./checkbox";
import { Slider } from "./slider";
import { Switch } from "./switch";

let mockActiveUniwind: ReturnType<typeof createUniwindMock> | undefined;

jest.mock("uniwind", () => {
  const actual = jest.requireActual<typeof UniwindModule>("../../testing/uniwind");
  return {
    ...actual,
    useResolveClassNames: (className: string) =>
      (mockActiveUniwind ?? actual).useResolveClassNames(className),
  };
});

describe("Switch (native)", () => {
  afterEach(() => {
    Platform.OS = "ios";
    mockActiveUniwind = undefined;
  });

  it("exposes switch state and reports changes", async () => {
    const onValueChange = jest.fn();
    await render(<Switch value={false} onValueChange={onValueChange} label="Notifications" />);
    const control = screen.getByRole("switch");
    expect(control).toHaveProp("value", false);
    expect(control).toHaveProp("accessibilityLabel", "Notifications");
    await fireEvent(control, "valueChange", true);
    expect(onValueChange).toHaveBeenCalledWith(true);
  });

  it("plays no toggle haptic on iOS, where UISwitch plays the system one", async () => {
    const toggle = jest.spyOn(haptics, "toggle");
    await render(<Switch value={false} onValueChange={jest.fn()} label="N" />);
    await fireEvent(screen.getByRole("switch"), "valueChange", true);
    expect(toggle).not.toHaveBeenCalled();
    toggle.mockRestore();
  });

  it("ticks the Android toggle haptic with the next state", async () => {
    Platform.OS = "android";
    const toggle = jest.spyOn(haptics, "toggle");
    await render(<Switch value={false} onValueChange={jest.fn()} label="N" />);
    await fireEvent(screen.getByLabelText("N"), "valueChange", true);
    expect(toggle).toHaveBeenCalledWith(true);
    toggle.mockRestore();
  });

  it("renders a contrasting white thumb over the track", async () => {
    await render(<Switch value={false} onValueChange={jest.fn()} label="N" />);
    expect(screen.getByRole("switch")).toHaveProp("thumbTintColor", "#FFFFFF");
  });

  it.each([
    ["dark green", "#30D158", "#171717"],
    ["dark neutral", "#F5F5F5", "#111111"],
    ["dark blue", "#2C67EC", "#FFFFFF"],
  ])(
    "uses on-scrim unchecked and accent-contrast checked for %s",
    async (_name, solid, contrast) => {
      mockActiveUniwind = createUniwindMock({
        "accent.solid": solid,
        "accent.contrast": contrast,
      });
      const { rerender } = await render(
        <Switch value={false} onValueChange={jest.fn()} label="N" />,
      );
      expect(screen.getByRole("switch")).toHaveProp("thumbTintColor", "#FFFFFF");
      await rerender(<Switch value onValueChange={jest.fn()} label="N" />);
      expect(screen.getByRole("switch")).toHaveProp("thumbTintColor", contrast);
    },
  );
});

describe("Checkbox (native)", () => {
  it("exposes checkbox state and toggles", async () => {
    const onValueChange = jest.fn();
    await render(<Checkbox value={false} onValueChange={onValueChange} label="Remember me" />);
    const control = screen.getByRole("checkbox");
    expect(control.props["accessibilityState"]).toMatchObject({ checked: false });
    await fireEvent.press(control);
    expect(onValueChange).toHaveBeenCalledWith(true);
  });

  it("renders the checked indicator", async () => {
    await render(<Checkbox value onValueChange={() => undefined} label="Remember me" />);
    expect(screen.getByRole("checkbox").props["accessibilityState"]).toMatchObject({
      checked: true,
    });
  });
});

describe("Slider (native)", () => {
  afterEach(() => {
    Platform.OS = "ios";
  });

  it("renders the SwiftUI slider on iOS and commits when editing ends", async () => {
    const onValueChange = jest.fn();
    const onValueCommit = jest.fn();
    await render(
      <Slider
        testID="volume"
        value={50}
        onValueChange={onValueChange}
        onValueCommit={onValueCommit}
        min={0}
        max={100}
        label="Volume"
      />,
    );
    // The SwiftUI host mounts once the wrapper reports a non-zero layout.
    await fireEvent(screen.getByTestId("volume"), "layout", {
      nativeEvent: { layout: { x: 0, y: 0, width: 200, height: 48 } },
    });
    const slider = screen.getByTestId("ios-slider");
    expect(slider).toHaveProp("accessibilityLabel", "Volume");
    expect(slider.props["accessibilityValue"]).toStrictEqual({ min: 0, max: 100, now: 50 });
    slider.props["onValueChange"]?.(30);
    expect(onValueChange).toHaveBeenCalledWith(30);
    slider.props["onEditingChanged"]?.(true);
    expect(onValueCommit).not.toHaveBeenCalled();
    slider.props["onEditingChanged"]?.(false);
    expect(onValueCommit).toHaveBeenCalledWith(30);
  });

  it("fires change+commit on Android accessibility actions", async () => {
    Platform.OS = "android";
    const onValueChange = jest.fn();
    const onValueCommit = jest.fn();
    await render(
      <Slider
        value={50}
        onValueChange={onValueChange}
        onValueCommit={onValueCommit}
        min={0}
        max={100}
        step={1}
        label="Volume"
      />,
    );
    const slider = screen.getByRole("adjustable");
    expect(slider.props["accessibilityValue"]).toStrictEqual({ min: 0, max: 100, now: 50 });
    await fireEvent(slider, "accessibilityAction", { nativeEvent: { actionName: "increment" } });
    expect(onValueChange).toHaveBeenCalledWith(51);
    expect(onValueCommit).toHaveBeenCalledWith(51);
    await fireEvent(slider, "accessibilityAction", { nativeEvent: { actionName: "decrement" } });
    expect(onValueChange).toHaveBeenCalledWith(49);
    expect(onValueCommit).toHaveBeenCalledWith(49);
  });

  it("steps by 5% of the range on Android when step is absent", async () => {
    Platform.OS = "android";
    const onValueChange = jest.fn();
    await render(
      <Slider value={50} onValueChange={onValueChange} min={0} max={100} label="Volume" />,
    );
    await fireEvent(screen.getByRole("adjustable"), "accessibilityAction", {
      nativeEvent: { actionName: "increment" },
    });
    expect(onValueChange).toHaveBeenCalledWith(55);
  });

  it("ignores Android accessibility actions when disabled", async () => {
    Platform.OS = "android";
    const onValueChange = jest.fn();
    const onValueCommit = jest.fn();
    await render(
      <Slider
        value={50}
        onValueChange={onValueChange}
        onValueCommit={onValueCommit}
        min={0}
        max={100}
        label="Volume"
        disabled
      />,
    );
    const slider = screen.getByRole("adjustable");
    expect(slider.props["accessibilityState"]).toMatchObject({ disabled: true });
    await fireEvent(slider, "accessibilityAction", { nativeEvent: { actionName: "increment" } });
    expect(onValueChange).not.toHaveBeenCalled();
    expect(onValueCommit).not.toHaveBeenCalled();
  });
});
