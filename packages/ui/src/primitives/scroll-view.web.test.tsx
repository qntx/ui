import { render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vite-plus/test";

import { ScrollInset } from "../scroll/scroll-inset";
import { createScrollToTopController, useScrollToTop } from "../scroll/scroll-to-top";
import { ScrollToTopScope } from "../scroll/scroll-to-top-scope";
import { List } from "./list";
import { ScrollView } from "./scroll-view";

function padding(id: string): number {
  const host = screen.getByTestId(id);
  const content = host.querySelector(".pad");
  if (content === null) {
    throw new Error("Missing content host");
  }
  let total = 0;
  for (let box: Element | null = content; box !== null; box = box.parentElement) {
    const style = getComputedStyle(box);
    if (style.display !== "contents") {
      total += Number(style.paddingBottom.replace("px", ""));
    }
    if (box === host) {
      return total;
    }
  }
  throw new Error("Detached content");
}

// happy-dom has no layout engine. Only boxes participate in the viewport's flex layout.
function layoutParent(element: HTMLElement): HTMLElement {
  let parent = element.parentElement;
  while (parent && getComputedStyle(parent).display === "contents") {
    parent = parent.parentElement;
  }
  if (parent === null) {
    throw new Error("Detached content");
  }
  return parent;
}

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
    const page = (bottom: number, spacing: number, edge: number) => (
      <ScrollInset bottom={80}>
        <style>{`.edge { padding-bottom: ${edge}px; gap: 16px } .pad { padding-bottom: ${spacing}px; gap: 12px }`}</style>
        <ScrollInset bottom={bottom}>
          <ScrollView testID="outer" className="edge" contentClassName="pad">
            <ScrollView testID="inner" className="edge" contentClassName="pad" />
          </ScrollView>
          <ScrollView testID="strip" horizontal className="edge" contentClassName="pad" />
        </ScrollInset>
      </ScrollInset>
    );
    const { rerender } = render(page(0, 4, 64));
    const outer = screen.getByTestId("outer");
    const content = outer.querySelector(".pad");
    for (const [edge, spacing] of [
      [64, 4],
      [0, 4],
      [4, 64],
      [0, 64],
      [0, 0],
    ] as const) {
      for (const bottom of [0, 36, 0]) {
        rerender(page(bottom, spacing, edge));
        expect(padding("outer")).toBe(edge + spacing + bottom);
        expect(padding("strip")).toBe(edge + spacing);
        expect(padding("inner")).toBe(edge + spacing);
        expect(outer.querySelector(".pad")).toBe(content);
        expect(outer.childElementCount).toBe(1);
        expect(getComputedStyle(outer).paddingBottom).toBe(`${edge}px`);
        expect(outer.querySelector("div")?.style.flexShrink).toBe("0");
        expect(layoutParent(screen.getByTestId("inner")).style.flexShrink).toBe("0");
        expect(content?.childElementCount).toBe(1);
      }
    }
  });

  it("keeps the focused draft when the axis changes", () => {
    const page = (horizontal: boolean, bottom: number) => (
      <ScrollInset bottom={bottom}>
        <ScrollView horizontal={horizontal} contentClassName="pad" testID="page">
          <input />
        </ScrollView>
      </ScrollInset>
    );
    const { rerender } = render(page(false, 0));
    const draft = screen.getByRole<HTMLInputElement>("textbox");
    draft.focus();
    draft.value = "draft";
    for (const bottom of [0, 36, 0]) {
      for (const [horizontal, clearance, shrink] of [
        [true, 0, ""],
        [false, bottom, "0"],
      ] as const) {
        rerender(page(horizontal, bottom));
        expect(screen.getByRole("textbox")).toBe(draft);
        expect(screen.getByTestId("page").querySelector(".pad > input")).toBe(draft);
        expect(draft.parentElement?.style.flexShrink).toBe(shrink);
        expect(document.activeElement).toBe(draft);
        expect(draft.value).toBe("draft");
        expect(padding("page")).toBe(clearance);
      }
    }
  });

  it("keeps the growing content in the viewport's flex layout without clearance", () => {
    render(
      <>
        <style>{`.frame { display:flex; flex-direction:column; height:400px }
          .column { display:flex; flex-grow:1; justify-content:flex-end }`}</style>
        <ScrollView className="frame" testID="frame" contentClassName="column">
          <button style={{ height: 40 }} />
        </ScrollView>
      </>,
    );
    const column = layoutParent(screen.getByRole("button"));
    expect(getComputedStyle(column).flexGrow).toBe("1");
    expect(getComputedStyle(column).justifyContent).toBe("flex-end");
    expect(layoutParent(column)).toBe(screen.getByTestId("frame"));
  });

  it("applies live clearance to the Legend content host", () => {
    const page = (bottom: number): ReactElement => (
      <ScrollInset bottom={bottom}>
        <List
          data={[]}
          renderItem={() => undefined}
          contentPaddingBottom={4}
          ListEmptyComponent={<ScrollView testID="empty" />}
        />
      </ScrollInset>
    );
    const { container, rerender } = render(page(0));
    const content = container.querySelector<HTMLElement>('[style*="padding-bottom"]');
    expect(content?.style.paddingBottom).toBe("4px");
    rerender(page(36));
    expect(content?.style.paddingBottom).toBe("40px");
    expect(screen.getByTestId("empty").style.paddingBottom).toBe("");
    expect(screen.getByTestId("empty").querySelector("div")?.style.paddingBottom).toBe("");
    rerender(page(0));
    expect(content?.style.paddingBottom).toBe("4px");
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
        <div data-testid="row" />
      </ScrollView>,
    );
    const inner = screen.getByTestId("row").parentElement;
    expect(inner?.className).toContain("gap-4");
  });

  it("scrolls horizontally when horizontal is set", () => {
    render(
      <ScrollView testID="s" horizontal>
        <div data-testid="chip" />
      </ScrollView>,
    );
    const el = screen.getByTestId("s");
    expect(el.className).toContain("overflow-x-auto");
    const row = layoutParent(screen.getByTestId("chip"));
    expect(row.className).toContain("flex-row");
    expect(layoutParent(row)).toBe(el);
  });

  it("jumps the live viewport, not the flow container", () => {
    const owner = createScrollToTopController();
    render(
      <ScrollToTopScope controller={owner}>
        <ScrollView testID="page" />
      </ScrollToTopScope>,
    );
    const host = screen.getByTestId("page");
    const root = document.documentElement;
    try {
      root.scrollTop = 200;
      owner.scrollToTop();
      expect(root.scrollTop).toBe(0);
      for (const overflow of ["auto", "scroll", "hidden"]) {
        host.style.overflowY = overflow;
        Object.defineProperty(host, "clientHeight", { configurable: true, value: 400 });
        Object.defineProperty(host, "scrollHeight", { configurable: true, value: 400 });
        root.scrollTop = 200;
        owner.scrollToTop();
        expect(root.scrollTop).toBe(0);
        Object.defineProperty(host, "scrollHeight", { configurable: true, value: 401 });
        root.scrollTop = 200;
        host.scrollTop = 1;
        owner.scrollToTop();
        expect(host.scrollTop).toBe(0);
        expect(root.scrollTop).toBe(200);
      }
    } finally {
      root.scrollTop = 0;
    }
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
