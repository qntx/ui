import { render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vite-plus/test";

import { useScrollToTop } from "../scroll/scroll-to-top";
import { ScrollToTopScope } from "../scroll/scroll-to-top-scope";
import { ScrollView } from "./scroll-view";

describe("ScrollView (web)", () => {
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
