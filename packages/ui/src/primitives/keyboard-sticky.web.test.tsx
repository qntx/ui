import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { KeyboardSticky } from "./keyboard-sticky";

describe("KeyboardSticky (web)", () => {
  it("renders a plain view and ignores native offsets", () => {
    render(
      <KeyboardSticky offset={{ closed: -8, opened: 4 }} testID="sticky">
        content
      </KeyboardSticky>,
    );
    expect(screen.getByTestId("sticky").getAttribute("class")).toBe("mv");
  });

  it("adds safe-area bottom padding beside the caller's classes", () => {
    render(
      <KeyboardSticky safeAreaBottom className="bg-card" testID="sticky">
        content
      </KeyboardSticky>,
    );
    const className = screen.getByTestId("sticky").getAttribute("class");
    expect(className).toContain("bg-card");
    expect(className).toContain("pb-[env(safe-area-inset-bottom)]");
  });
});
