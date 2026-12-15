import { describe, expect, it, jest } from "@jest/globals";
import { renderHook } from "@testing-library/react-native";
import { BackHandler } from "react-native";

import { useBackPress } from "./use-back-press.native";

describe("useBackPress (native)", () => {
  it("registers a hardware back handler only while enabled", async () => {
    const remove = jest.fn();
    const add = jest.spyOn(BackHandler, "addEventListener").mockReturnValue({ remove });
    const view = await renderHook(
      ({ enabled }: { enabled: boolean }) => {
        useBackPress(enabled, () => undefined);
      },
      { initialProps: { enabled: false } },
    );
    expect(add).not.toHaveBeenCalled();
    await view.rerender({ enabled: true });
    expect(add).toHaveBeenCalledWith("hardwareBackPress", expect.any(Function));
    await view.rerender({ enabled: false });
    expect(remove).toHaveBeenCalledTimes(1);
  });
});
