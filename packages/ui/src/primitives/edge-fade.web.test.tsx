import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { EdgeFade } from "./edge-fade";

describe("EdgeFade (web)", () => {
  it("fades the trailing edge toward the right in LTR and mirrors under rtl", () => {
    render(<EdgeFade edge="end" testID="fade" />);
    const fade = screen.getByTestId("fade");
    expect(fade.getAttribute("aria-hidden")).toBe("true");
    expect(fade.className).toContain("end-0");
    expect(fade.className).toContain("rtl:-scale-x-100");
    expect(fade.style.background).toContain("linear-gradient(to right, transparent");
  });

  it("fades the leading edge on the start side", () => {
    render(<EdgeFade edge="start" testID="fade" />);
    const fade = screen.getByTestId("fade");
    expect(fade.className).toContain("start-0");
    expect(fade.className).toContain("rtl:-scale-x-100");
    expect(fade.style.background).toContain("linear-gradient(to left, transparent");
  });
});
