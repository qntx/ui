import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { Sticky } from "./sticky";

describe("Sticky (web)", () => {
  it("pins to the top at the header z-index", () => {
    render(<Sticky testID="s">content</Sticky>);
    const el = screen.getByTestId("s");
    expect(el.className).toContain("sticky");
    expect(el.className).toContain("top-0");
    expect(el.className).toContain("z-header");
  });
});
