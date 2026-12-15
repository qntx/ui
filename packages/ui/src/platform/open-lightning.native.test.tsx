import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { Linking } from "react-native";

import { openLightning } from "./open-lightning.native";

describe("openLightning (native)", () => {
  beforeEach(() => {
    jest.restoreAllMocks();
  });

  it("opens a lightning URI through the system", () => {
    const open = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    openLightning("lightning:lnbc1abc");
    expect(open).toHaveBeenCalledWith("lightning:lnbc1abc");
  });

  it("refuses anything that is not a lightning URI", () => {
    const open = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    open.mockClear();
    openLightning("https://example.com");
    expect(open).not.toHaveBeenCalled();
  });
});
