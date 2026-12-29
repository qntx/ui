import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { View } from "./view";
import type { LayoutEvent } from "./view.types";

class ImmediateResizeObserver implements ResizeObserver {
  private readonly callback: ResizeObserverCallback;

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
  }

  observe = (): void => {
    this.callback([], this);
  };

  unobserve = (): void => undefined;

  disconnect = (): void => undefined;
}

describe("View (web)", () => {
  it("renders a div by default with the base layout class", () => {
    render(<View testID="v">content</View>);
    const el = screen.getByTestId("v");
    expect(el.tagName).toBe("DIV");
    expect(el.className).toContain("mv");
  });

  it.each([
    ["main", "MAIN"],
    ["nav", "NAV"],
    ["header", "HEADER"],
    ["article", "ARTICLE"],
    ["section", "SECTION"],
    ["list", "UL"],
    ["listitem", "LI"],
  ] as const)("maps role %s to <%s>", (role, tag) => {
    render(<View role={role} testID="v" />);
    expect(screen.getByTestId("v").tagName).toBe(tag);
  });

  it("keeps unknown roles on the role attribute", () => {
    render(<View role="alert" testID="v" />);
    const el = screen.getByTestId("v");
    expect(el.tagName).toBe("DIV");
    expect(el.getAttribute("role")).toBe("alert");
  });

  it("maps testID and accessibilityLabel", () => {
    render(<View testID="v" accessibilityLabel="region" />);
    const el = screen.getByTestId("v");
    expect(el.getAttribute("aria-label")).toBe("region");
  });

  it("passes through aria-* attributes", () => {
    render(<View testID="v" aria-live="polite" aria-hidden />);
    const el = screen.getByTestId("v");
    expect(el.getAttribute("aria-live")).toBe("polite");
    expect(el.getAttribute("aria-hidden")).toBe("true");
  });

  it("reports x and y relative to the parent element, not the viewport", () => {
    const rects: Record<string, { x: number; y: number; width: number; height: number }> = {
      parent: { x: 50, y: 200, width: 300, height: 400 },
      child: { x: 80, y: 260, width: 100, height: 40 },
    };
    vi.stubGlobal("ResizeObserver", ImmediateResizeObserver);
    const original = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function (this: Element) {
      // oxlint-disable-next-line vitest/no-conditional-in-test -- the mock doubles for unmeasured elements
      const rect = rects[(this as HTMLElement).dataset["testid"] ?? ""];
      // oxlint-disable-next-line vitest/no-conditional-in-test -- the mock doubles for unmeasured elements
      return rect === undefined ? original.call(this) : (rect as DOMRect);
    };
    try {
      let event: LayoutEvent | undefined;
      render(
        <View testID="parent">
          <View
            testID="child"
            onLayout={(e) => {
              event = e;
            }}
          />
        </View>,
      );
      expect(event?.nativeEvent.layout).toMatchObject({ x: 30, y: 60, width: 100, height: 40 });
    } finally {
      Element.prototype.getBoundingClientRect = original;
    }
  });

  it("reports layout through onLayout with RN-shaped data", () => {
    vi.stubGlobal("ResizeObserver", ImmediateResizeObserver);
    let event: LayoutEvent | undefined;
    render(
      <View
        testID="v"
        onLayout={(e) => {
          event = e;
        }}
      />,
    );
    expect(event).toBeDefined();
    expect(event?.nativeEvent.layout).toMatchObject({
      x: expect.any(Number),
      y: expect.any(Number),
      width: expect.any(Number),
      height: expect.any(Number),
    });
  });

  it("does not read layout while attaching the measured ref", () => {
    let notify: (() => void) | undefined;
    class ControlledResizeObserver implements ResizeObserver {
      private readonly callback: ResizeObserverCallback;

      constructor(callback: ResizeObserverCallback) {
        this.callback = callback;
      }

      observe = (): void => {
        notify = () => {
          this.callback([], this);
        };
      };

      unobserve = (): void => undefined;

      disconnect = (): void => undefined;
    }
    vi.stubGlobal("ResizeObserver", ControlledResizeObserver);
    const read = vi.spyOn(Element.prototype, "getBoundingClientRect");
    let event: LayoutEvent | undefined;
    render(
      <View
        testID="v"
        onLayout={(e) => {
          event = e;
        }}
      />,
    );
    expect(read).not.toHaveBeenCalled();
    expect(event).toBeUndefined();
    notify?.();
    expect(read).toHaveBeenCalled();
    expect(event).toBeDefined();
  });
});
