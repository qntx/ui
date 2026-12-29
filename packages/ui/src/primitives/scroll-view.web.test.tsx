import { render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vite-plus/test";

import { ScrollInset } from "../scroll/scroll-inset";
import { useScrollToTop } from "../scroll/scroll-to-top";
import { ScrollToTopScope } from "../scroll/scroll-to-top-scope";
import { ScrollView } from "./scroll-view";

describe("ScrollView (web)", () => {
  it("only the outer vertical host pays", () => {
    for (const bottom of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() =>
        render(
          <ScrollInset bottom={bottom}>
            <ScrollView />
          </ScrollInset>,
        ),
      ).toThrow(new RangeError("Invalid scroll inset"));
    }
    render(
      <ScrollInset bottom={80}>
        <ScrollInset bottom={36}>
          <ScrollView testID="outer">
            <ScrollView testID="inner" />
          </ScrollView>
          <ScrollView testID="strip" horizontal />
        </ScrollInset>
      </ScrollInset>,
    );
    const padding = (id: string): string | undefined =>
      screen.getByTestId(id).querySelector("div")?.style.paddingBottom;
    expect(padding("outer")).toBe("36px");
    expect(padding("strip")).toBe("");
    expect(padding("inner")).toBe("");
  });

  it("renders children in a flow container that leaves scrolling to the window", () => {
    render(
      <ScrollView testID="s">
        <div data-testid="child" />
      </ScrollView>,
    );
    const el = screen.getByTestId("s");
    expect(el.className).not.toContain("overflow-y-auto");
    expect(screen.getByTestId("child")).toBeDefined();
  });

  it("applies contentClassName to the inner content element", () => {
    render(
      <ScrollView testID="s" contentClassName="gap-4">
        <div />
      </ScrollView>,
    );
    const inner = screen.getByTestId("s").firstElementChild;
    expect(inner?.className).toContain("gap-4");
  });

  it("scrolls horizontally when horizontal is set", () => {
    render(<ScrollView testID="s" horizontal />);
    const el = screen.getByTestId("s");
    expect(el.className).toContain("overflow-x-auto");
    expect(el.firstElementChild?.className).toContain("flex-row");
  });

  it("registers its scroll-to-top with the nearest scope", () => {
    const scrollTo = vi.spyOn(HTMLElement.prototype, "scrollTo").mockReturnValue(undefined);
    function Trigger(): ReactElement {
      const scrollToTop = useScrollToTop();
      return <button data-testid="trigger" onClick={scrollToTop} />;
    }
    render(
      <ScrollToTopScope>
        <Trigger />
        <ScrollView testID="s" />
      </ScrollToTopScope>,
    );
    screen.getByTestId("trigger").click();
    expect(scrollTo).toHaveBeenCalledWith({ top: 0 });
    scrollTo.mockRestore();
  });
});
