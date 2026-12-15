import { render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { useBreakpoint } from "./use-breakpoint";

function stubWidth(width: number): void {
  vi.stubGlobal("matchMedia", (query: string) => {
    const match = /\(min-width:\s*(\d+)px\)/.exec(query);
    const px = match === null ? 0 : Number(match[1]);
    return {
      matches: width >= px,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      onchange: null,
      dispatchEvent: () => false,
    };
  });
}

function Probe(): ReactElement {
  return <span data-testid="bp">{useBreakpoint()}</span>;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useBreakpoint (web)", () => {
  it("returns base below sm", () => {
    stubWidth(390);
    render(<Probe />);
    expect(screen.getByTestId("bp").textContent).toBe("base");
  });

  it("returns the largest matching breakpoint", () => {
    stubWidth(1100);
    render(<Probe />);
    expect(screen.getByTestId("bp").textContent).toBe("lg");
    stubWidth(1400);
  });
});
