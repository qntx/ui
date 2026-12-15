import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";

import { haptics } from "../platform/haptics";
import { getToasts, toast } from "./toast";
import { ToastHost } from "./toast-host";

afterEach(() => {
  // Clear leftover entries and their auto-dismiss timers between tests.
  for (const entry of getToasts()) {
    toast.dismiss(entry.id);
  }
});

describe("ToastHost (native)", () => {
  it("renders a shown toast and announces it", async () => {
    const announce = jest
      .spyOn(AccessibilityInfo, "announceForAccessibility")
      .mockImplementation(() => {});
    await render(<ToastHost />);
    await act(() => {
      toast.show({ message: "Post published" });
    });
    expect(screen.getByText("Post published")).toBeOnTheScreen();
    expect(announce).toHaveBeenCalledWith("Post published");
    announce.mockRestore();
  });

  it("auto-dismisses after 4 seconds", async () => {
    jest.useFakeTimers();
    try {
      await render(<ToastHost />);
      await act(() => {
        toast.show({ message: "temp" });
      });
      expect(screen.getByText("temp")).toBeOnTheScreen();
      await act(() => {
        jest.advanceTimersByTime(4500);
      });
      expect(screen.queryByText("temp")).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it("fires the action and dismisses by id", async () => {
    const onPress = jest.fn();
    await render(<ToastHost />);
    await act(() => {
      toast.show({ message: "Failed", tone: "danger", action: { label: "Retry", onPress } });
    });
    await fireEvent.press(screen.getByText("Retry"));
    expect(onPress).toHaveBeenCalledTimes(1);
    // Pressing the action dismisses its toast.
    expect(screen.queryByText("Failed")).toBeNull();
    await act(() => {
      const id = toast.show({ message: "Bye" });
      toast.dismiss(id);
    });
    expect(screen.queryByText("Bye")).toBeNull();
  });

  it("fires the error haptic only for a danger toast", async () => {
    const error = jest.spyOn(haptics, "error");
    await render(<ToastHost />);
    await act(() => {
      toast.show({ message: "Fine" });
      toast.show({ message: "Failed", tone: "danger" });
    });
    expect(error).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });
});
