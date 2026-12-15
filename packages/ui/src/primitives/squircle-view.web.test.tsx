import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { SquircleView } from "./squircle-view";

describe("SquircleView (web)", () => {
  it("renders children with the squircle marker and caller classes", () => {
    render(
      <SquircleView className="bg-card rounded-xl" testID="sq">
        content
      </SquircleView>,
    );
    const el = screen.getByTestId("sq");
    expect(el.tagName).toBe("DIV");
    expect(el.className).toContain("squircle");
    expect(el.className).toContain("rounded-xl");
    expect(el.className).toContain("bg-card");
    expect(el.textContent).toBe("content");
  });
});
