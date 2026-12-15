import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { SoftEdgeBand } from "./soft-edge-band";

describe("SoftEdgeBand (web)", () => {
  it("fills its parent and never takes touches", () => {
    render(<SoftEdgeBand edge="top" fade={16} testID="band" />);
    const band = screen.getByTestId("band");
    expect(band.getAttribute("aria-hidden")).toBe("true");
    expect(band.className).toContain("pointer-events-none");
    expect(band.className).toContain("size-full");
  });

  it("holds the opaque base on the top edge and fades out over the last fade px", () => {
    render(<SoftEdgeBand edge="top" fade={16} testID="band" />);
    const band = screen.getByTestId("band");
    expect(band.style.background).toBe(
      "linear-gradient(to bottom, var(--color-base) calc(100% - 16px), transparent)",
    );
  });

  it("mirrors for the bottom edge — transparent on the inside, base on the pane edge", () => {
    render(<SoftEdgeBand edge="bottom" fade={16} testID="band" />);
    const band = screen.getByTestId("band");
    expect(band.style.background).toBe(
      "linear-gradient(to top, var(--color-base) calc(100% - 16px), transparent)",
    );
  });
});
