import { describe, expect, it, jest } from "@jest/globals";
import { cleanup, render, screen } from "@testing-library/react-native";

import { AddressText } from "./address-text";

jest.mock("uniwind", () => jest.requireActual("../../testing/uniwind"));

const groups = ["bc1q", "xy2k", "gdyg", "9rsz", "q4zu"];

describe("AddressText (native)", () => {
  it("renders alternating nested groups joined by thin spaces", async () => {
    await cleanup();
    await render(<AddressText groups={groups} testID="address" />);
    const address = screen.getByTestId("address");
    expect(address).toHaveTextContent("bc1q\u2009xy2k\u2009gdyg\u20099rsz\u2009q4zu");
    expect(address).toHaveProp("accessibilityLabel", groups.join(""));
  });

  it("renders the short form", async () => {
    await cleanup();
    await render(<AddressText groups={[...groups, "w5my", "h0p4"]} short testID="address" />);
    const address = screen.getByTestId("address");
    expect(address).toHaveTextContent("bc1q\u2009xy2k\u2009…\u2009w5my\u2009h0p4");
    expect(address).toHaveProp("numberOfLines", 1);
    expect(address).toHaveProp("ellipsizeMode", "clip");
  });
});
