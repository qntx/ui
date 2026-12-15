import { render } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { ICON_DATA } from "../generated/icons.gen";
import { Icon } from "./icon";
import { iconNames } from "./icon-spec";

describe("Icon (web)", () => {
  it("renders every registry name as an svg", () => {
    for (const name of iconNames) {
      const { container, unmount } = render(<Icon name={name} testID={`icon-${name}`} />);
      const svg = container.querySelector("svg");
      expect(svg, `icon "${name}"`).not.toBeNull();
      expect(svg?.dataset["testid"]).toBe(`icon-${name}`);
      unmount();
    }
  });

  it("is decorative by default", () => {
    const { container } = render(<Icon name="home" />);
    const svg = container.querySelector("svg");
    expect(svg?.getAttribute("aria-hidden")).toBe("true");
    expect(svg?.getAttribute("role")).toBeNull();
    expect(svg?.querySelector("title")).toBeNull();
  });

  it("exposes the label when given", () => {
    const { container } = render(<Icon name="home" accessibilityLabel="Home" />);
    const svg = container.querySelector("svg");
    expect(svg?.getAttribute("role")).toBe("img");
    expect(svg?.getAttribute("aria-hidden")).toBeNull();
    expect(svg?.querySelector("title")?.textContent).toBe("Home");
  });

  it("renders inactive icons as line and fill-activated icons solid", () => {
    const line = ICON_DATA.home.line[0]?.[1]["d"];
    const fill = ICON_DATA.home.fill?.[0]?.[1]["d"];
    const { container, rerender } = render(<Icon name="home" />);
    expect(container.querySelector("path")?.getAttribute("d")).toBe(line);
    rerender(<Icon name="home" active />);
    expect(container.querySelector("path")?.getAttribute("d")).toBe(fill);
    expect(fill).not.toBe(line);
  });

  it("explore active renders the fill glyph", () => {
    const { line, fill } = ICON_DATA.explore;
    expect(fill).toBeDefined();
    const { container } = render(<Icon name="explore" active />);
    const nodes = [...container.querySelectorAll("svg > *")].map((element) =>
      element.tagName.toLowerCase(),
    );
    expect(nodes).toStrictEqual(fill?.map(([tag]) => tag));
    expect(fill).not.toStrictEqual(line);
  });

  it("keeps same-activated icons on the line glyph when active", () => {
    const line = ICON_DATA.repost.line[0]?.[1]["d"];
    const { container } = render(<Icon name="repost" active />);
    const svg = container.querySelector("svg");
    expect(container.querySelector("path")?.getAttribute("d")).toBe(line);
    expect(svg?.getAttribute("stroke")).toBeNull();
  });

  it("renders on the icon's own grid", () => {
    const { container } = render(<Icon name="home" />);
    expect(container.querySelector("svg")?.getAttribute("viewBox")).toBe(ICON_DATA.home.viewBox);
  });

  it("maps contexts to pixel sizes", () => {
    const { container, rerender } = render(<Icon name="home" size="nav" />);
    const width = (): string | null | undefined =>
      container.querySelector("svg")?.getAttribute("width");
    expect(width()).toBe("26");
    rerender(<Icon name="home" size="action" />);
    expect(width()).toBe("20");
    rerender(<Icon name="home" size="row" />);
    expect(width()).toBe("22");
    rerender(<Icon name="home" size="video" />);
    expect(width()).toBe("24");
    rerender(<Icon name="home" size="display" />);
    expect(width()).toBe("24");
    rerender(<Icon name="home" />);
    expect(width()).toBe("16");
    rerender(<Icon name="home" size="hero" />);
    expect(width()).toBe("40");
  });

  it("computes strokeWidth from the context stroke", () => {
    const strokeOf = (c: HTMLElement): string | null | undefined =>
      c.querySelector("[stroke]")?.getAttribute("stroke-width");
    const { container, rerender } = render(<Icon name="reply" size="action" />);
    expect(Number(strokeOf(container))).toBeCloseTo((1.6 * 24) / 20);
    rerender(<Icon name="reply" size="nav" />);
    expect(Number(strokeOf(container))).toBeCloseTo((2.5 * 24) / 26);
  });

  it("applies the context's default color and lets callers override it", () => {
    const { container, rerender } = render(<Icon name="reply" size="action" />);
    expect(container.querySelector("svg")?.getAttribute("class")).toBe("text-icon-muted");
    rerender(<Icon name="reply" size="action" className="text-danger" />);
    expect(container.querySelector("svg")?.getAttribute("class")).toBe("text-danger");
  });

  it("inks the active nav glyph and keeps inactive muted", () => {
    const { container, rerender } = render(<Icon name="notifications" size="nav" />);
    expect(container.querySelector("svg")?.getAttribute("class")).toBe("text-icon-muted");
    rerender(<Icon name="notifications" size="nav" active />);
    expect(container.querySelector("svg")?.getAttribute("class")).toBe("text-ink");
  });

  it("bakes the optical scale into a centered transform", () => {
    const { container } = render(<Icon name="share" size="action" />);
    const node = container.querySelector("[stroke]");
    expect(node?.getAttribute("transform")).toBe("translate(12 12) scale(1.12) translate(-12 -12)");
  });

  it("renders the dots icons as fills untouched by context stroke", () => {
    const { container } = render(<Icon name="menu" size="action" />);
    expect(container.querySelector("[stroke]")).toBeNull();
    expect(container.querySelector("path")?.getAttribute("fill")).toBe("currentColor");
  });

  it("mirrors in rtl contexts only when mirrorInRtl is set", () => {
    const { container, rerender } = render(<Icon name="back" mirrorInRtl />);
    expect(container.querySelector("svg")?.getAttribute("class")).toContain("rtl:-scale-x-100");
    rerender(<Icon name="back" />);
    expect(container.querySelector("svg")?.classList.contains("rtl:-scale-x-100")).toBe(false);
  });
});
