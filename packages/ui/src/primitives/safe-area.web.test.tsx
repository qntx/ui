import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { SafeArea } from "./safe-area";

describe("SafeArea (web)", () => {
  it("renders children in a plain view", () => {
    render(
      <SafeArea testID="s" edges={["top"]}>
        <span data-testid="child" />
      </SafeArea>,
    );
    expect(screen.getByTestId("child")).toBeDefined();
    expect(screen.getByTestId("s").className).toContain("mv");
  });
});
