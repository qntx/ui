import { render } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { Path, Rect, Svg } from "./svg";

describe("Svg (web)", () => {
  it("renders svg with size and viewBox", () => {
    const { container } = render(
      <Svg width={16} height={16} viewBox="0 0 16 16" testID="qr">
        <Rect width={16} height={16} fill="currentColor" />
      </Svg>,
    );
    const svg = container.querySelector("svg");
    expect(svg?.getAttribute("width")).toBe("16");
    expect(svg?.getAttribute("viewBox")).toBe("0 0 16 16");
    expect(svg?.dataset["testid"]).toBe("qr");
    const rect = container.querySelector("rect");
    expect(rect?.getAttribute("fill")).toBe("currentColor");
  });

  it("renders Path props as attributes", () => {
    const { container } = render(
      <Svg>
        <Path
          d="M0 0h16v16H0z"
          fill="none"
          stroke="#fff"
          strokeWidth={2}
          strokeLinejoin="round"
          fillRule="evenodd"
        />
      </Svg>,
    );
    const path = container.querySelector("path");
    expect(path?.getAttribute("d")).toBe("M0 0h16v16H0z");
    expect(path?.getAttribute("stroke-width")).toBe("2");
    expect(path?.getAttribute("stroke-linejoin")).toBe("round");
    expect(path?.getAttribute("fill-rule")).toBe("evenodd");
  });

  it("is decorative by default and labeled when given", () => {
    const { container, rerender } = render(<Svg />);
    expect(container.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    rerender(<Svg accessibilityLabel="Code" />);
    const svg = container.querySelector("svg");
    expect(svg?.getAttribute("role")).toBe("img");
    expect(svg?.getAttribute("aria-label")).toBe("Code");
    expect(svg?.getAttribute("aria-hidden")).toBeNull();
  });

  it("passes the optional svg, rect and path attributes through", () => {
    const { container } = render(
      <Svg colorClassName="text-accent" dataValue="modules" accessibilityLabel="Code">
        <Rect x={1} y={2} width={3} height={4} rx={1} fill="currentColor" />
        <Path d="M0 0h4" strokeLinecap="round" opacity={0.5} />
      </Svg>,
    );
    const svg = container.querySelector("svg");
    expect(svg?.getAttribute("class")).toContain("text-accent");
    expect(svg?.dataset["value"]).toBe("modules");
    const rect = container.querySelector("rect");
    expect(rect?.getAttribute("x")).toBe("1");
    expect(rect?.getAttribute("y")).toBe("2");
    expect(rect?.getAttribute("rx")).toBe("1");
    const path = container.querySelector("path");
    expect(path?.getAttribute("stroke-linecap")).toBe("round");
    expect(path?.getAttribute("opacity")).toBe("0.5");
  });
});
