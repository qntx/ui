import { render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { Text } from "./text";

describe("Text (web)", () => {
  it("renders a span by default", () => {
    render(<Text testID="t">hello</Text>);
    expect(screen.getByTestId("t").tagName).toBe("SPAN");
  });

  it("defaults to the body size", () => {
    render(<Text testID="t">hello</Text>);
    expect(screen.getByTestId("t").getAttribute("class")).toBe("text-body");
  });

  it("lets an explicit size class override the default", () => {
    render(
      <Text className="text-xs" testID="t">
        hello
      </Text>,
    );
    expect(screen.getByTestId("t").getAttribute("class")).toBe("text-xs");
  });

  it("keeps colour classes from other groups alongside the default size", () => {
    render(
      <Text className="text-muted text-center" testID="t">
        hello
      </Text>,
    );
    expect(screen.getByTestId("t").getAttribute("class")).toBe("text-body text-muted text-center");
  });

  it("merges custom size tokens over the default", () => {
    render(
      <Text className="text-2xs" testID="t">
        hello
      </Text>,
    );
    expect(screen.getByTestId("t").getAttribute("class")).toBe("text-2xs");
  });

  it("lets a nested Text inherit the parent size instead of the default", () => {
    render(
      <Text className="text-2xs" testID="outer">
        hello <Text testID="inner">world</Text>
      </Text>,
    );
    expect(screen.getByTestId("outer").getAttribute("class")).toBe("text-2xs");
    expect(screen.getByTestId("inner").className).toBe("");
  });

  it("applies an explicit size on a nested Text", () => {
    render(
      <Text className="text-2xs" testID="outer">
        hello{" "}
        <Text className="text-xs" testID="inner">
          world
        </Text>
      </Text>,
    );
    expect(screen.getByTestId("inner").getAttribute("class")).toBe("text-xs");
  });

  it("keeps a nested Text nested beyond one level", () => {
    render(
      <Text testID="outer">
        a{" "}
        <Text testID="mid">
          b <Text testID="deep">c</Text>
        </Text>
      </Text>,
    );
    expect(screen.getByTestId("deep").className).toBe("");
  });

  it.each([1, 3, 6] as const)("maps heading level %s to h%s", (level) => {
    render(
      <Text role="heading" level={level} testID="t">
        Title
      </Text>,
    );
    const el = screen.getByTestId("t");
    expect(el.tagName).toBe(`H${level}`);
    expect(screen.getByRole("heading", { level })).toBe(el);
  });

  it("renders alert as a span with role=alert and aria-live=polite", () => {
    render(
      <Text role="alert" testID="t">
        Required
      </Text>,
    );
    const el = screen.getByTestId("t");
    expect(el.tagName).toBe("SPAN");
    expect(el.getAttribute("role")).toBe("alert");
    expect(el.getAttribute("aria-live")).toBe("polite");
    expect(screen.getByRole("alert")).toBe(el);
  });

  it("clamps numberOfLines with -webkit-line-clamp", () => {
    render(
      <Text numberOfLines={2} testID="t">
        long text
      </Text>,
    );
    const el = screen.getByTestId("t");
    expect(el.getAttribute("style")).toContain("line-clamp: 2");
  });

  it("passes through dir", () => {
    render(
      <Text dir="auto" testID="t">
        مرحبا
      </Text>,
    );
    expect(screen.getByTestId("t").getAttribute("dir")).toBe("auto");
  });

  it("maps explicit selection choices to user-select", () => {
    render(
      <>
        <Text selectable testID="yes">
          copyable
        </Text>
        <Text selectable={false} testID="no">
          protected
        </Text>
      </>,
    );
    expect(screen.getByTestId("yes").style.userSelect).toBe("text");
    expect(screen.getByTestId("no").style.userSelect).toBe("none");
    expect(renderToStaticMarkup(<Text selectable>copyable</Text>)).toContain(
      "-webkit-user-select:text",
    );
    expect(renderToStaticMarkup(<Text selectable={false}>protected</Text>)).toContain(
      "-webkit-user-select:none",
    );
  });

  describe("shrink-to-fit", () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    /** Happy-dom lays nothing out — hand the measurement a box and a natural width. */
    function stubMeasure(clientWidth: number, scrollWidth: number): void {
      vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(clientWidth);
      vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(scrollWidth);
      vi.spyOn(globalThis, "getComputedStyle").mockReturnValue({
        fontSize: "44px",
      } as CSSStyleDeclaration);
    }

    function restoreDocumentFonts(original: PropertyDescriptor | undefined): void {
      if (original === undefined) {
        Reflect.deleteProperty(document, "fonts");
        return;
      }
      Object.defineProperty(document, "fonts", original);
    }

    it("scales the font down to the floor when the line overflows", () => {
      stubMeasure(100, 200);
      render(
        <Text adjustsFontSizeToFit minimumFontScale={0.7} numberOfLines={1} testID="t">
          Unpin from profile
        </Text>,
      );
      const el = screen.getByTestId("t");
      // 44 × max(0.7, 100/200) — the floor binds, the label shrinks instead of clipping.
      expect(el.style.fontSize).toBe("30.8px");
      expect(el.style.whiteSpace).toBe("nowrap");
      expect(el.style.textOverflow).toBe("ellipsis");
    });

    it("shrinks above the floor when the overflow is moderate", () => {
      stubMeasure(150, 200);
      render(
        <Text adjustsFontSizeToFit minimumFontScale={0.7} numberOfLines={1} testID="t">
          从主页取消置顶
        </Text>,
      );
      // 44 × 150/200 = 33 — above the floor, no truncation.
      expect(screen.getByTestId("t").style.fontSize).toBe("33px");
    });

    it("refits after the initial web font load", async () => {
      let naturalWidth = 200;
      vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(100);
      vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockImplementation(() => naturalWidth);
      vi.spyOn(globalThis, "getComputedStyle").mockReturnValue({
        fontSize: "44px",
      } as CSSStyleDeclaration);
      const originalFonts = Object.getOwnPropertyDescriptor(document, "fonts");
      Object.defineProperty(document, "fonts", {
        configurable: true,
        value: { ready: Promise.resolve() },
      });
      try {
        render(
          <Text adjustsFontSizeToFit minimumFontScale={0.5} numberOfLines={1} testID="t">
            1,284,703,261.58
          </Text>,
        );
        const el = screen.getByTestId("t");
        expect(el.style.fontSize).toBe("22px");
        naturalWidth = 100;
        await vi.waitFor(() => {
          expect(el.style.fontSize).toBe("");
        });
      } finally {
        restoreDocumentFonts(originalFonts);
      }
    });

    it("scales nested text by the line's factor", () => {
      vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(100);
      vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(200);
      const fontSizes: Readonly<Record<string, string>> = { outer: "40px", inner: "20px" };
      vi.spyOn(globalThis, "getComputedStyle").mockImplementation(
        (element) =>
          ({
            fontSize: fontSizes[(element as HTMLElement).dataset["testid"] as "outer" | "inner"],
          }) as CSSStyleDeclaration,
      );
      render(
        <Text adjustsFontSizeToFit minimumFontScale={0.5} numberOfLines={1} testID="outer">
          total
          <Text className="text-xs" testID="inner">
            unit
          </Text>
        </Text>,
      );
      expect(screen.getByTestId("outer").style.fontSize).toBe("20px");
      expect(screen.getByTestId("inner").style.fontSize).toBe("10px");
    });

    it("leaves the class size alone when the line already fits", () => {
      stubMeasure(200, 100);
      render(
        <Text adjustsFontSizeToFit minimumFontScale={0.7} numberOfLines={1} testID="t">
          Save
        </Text>,
      );
      expect(screen.getByTestId("t").style.fontSize).toBe("");
    });
  });
});
