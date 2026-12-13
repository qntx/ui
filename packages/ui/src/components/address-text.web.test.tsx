import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { AddressText } from "./address-text";

const groups = ["bc1q", "xy2k", "gdyg", "9rsz", "q4zu"];

describe("AddressText (web)", () => {
  it("renders alternating unbreakable groups joined by thin spaces", () => {
    render(<AddressText groups={groups} testID="address" />);
    const address = screen.getByTestId("address");
    expect(address.textContent).toBe("bc1q\u2009xy2k\u2009gdyg\u20099rsz\u2009q4zu");
    const parts = [...address.querySelectorAll(".inline-block")];
    expect(parts).toHaveLength(5);
    expect(parts[0]?.getAttribute("class")).toContain("text-ink");
    expect(parts[1]?.getAttribute("class")).toContain("text-ink-secondary");
    expect(parts[0]?.getAttribute("class")).toContain("inline-block");
    for (const [index, part] of parts.entries()) {
      expect(part.textContent?.endsWith("\u2009")).toBe(index < parts.length - 1);
    }
  });

  it("shortens to the first two and last two groups", () => {
    render(<AddressText groups={[...groups, "w5my", "h0p4"]} short testID="address" />);
    expect(screen.getByTestId("address").textContent).toBe(
      "bc1q\u2009xy2k\u2009…\u2009w5my\u2009h0p4",
    );
  });

  it("uses the plain address as its label", () => {
    render(<AddressText groups={groups} short testID="address" />);
    expect(screen.getByTestId("address").getAttribute("aria-label")).toBe(groups.join(""));
  });
});
