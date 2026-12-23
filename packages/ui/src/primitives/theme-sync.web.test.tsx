import { act, fireEvent, render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { colors } from "@qntx/ui-tokens";

import { HoverCard } from "./hover-card.web";
import { ScopedTheme } from "./scoped-theme.web";
import { ThemeSync } from "./theme-sync.web";

type Mql = MediaQueryList & { emit: (matches: boolean) => void };

function fakeMatchMedia(initial: boolean): Mql {
  const listeners = new Set<EventListener>();
  const mql = {
    media: "(prefers-color-scheme: dark)",
    addEventListener: (_type: string, cb: EventListener) => {
      listeners.add(cb);
    },
    removeEventListener: (_type: string, cb: EventListener) => {
      listeners.delete(cb);
    },
    addListener: (cb: EventListener) => {
      listeners.add(cb);
    },
    removeListener: (cb: EventListener) => {
      listeners.delete(cb);
    },
    onchange: null,
    emit(matches: boolean) {
      state.matches = matches;
      for (const cb of listeners) {
        cb(new Event("change"));
      }
    },
    dispatchEvent: () => true,
  };
  const state = { matches: initial };
  Object.defineProperty(mql, "matches", { get: () => state.matches });
  return mql as unknown as Mql;
}

describe("ThemeSync (web)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete document.documentElement.dataset["brand"];
    delete document.documentElement.dataset["theme"];
    delete document.documentElement.dataset["accent"];
    delete document.documentElement.dataset["textSize"];
    document.documentElement.style.colorScheme = "";
    document.querySelector('meta[name="theme-color"]')?.remove();
  });

  it("sets data-theme, color-scheme and the theme-color meta", () => {
    vi.stubGlobal("matchMedia", () => fakeMatchMedia(true));
    render(<ThemeSync accent="green" textSize="default" theme="dark" />);
    expect(document.documentElement.dataset["theme"]).toBe("dark");
    expect(document.documentElement.style.colorScheme).toBe("dark");
    const meta = document.querySelector('meta[name="theme-color"]');
    expect(meta?.getAttribute("content")).toBe(colors.meowl.dark["bg.canvas"]);
  });

  it("follows prefers-color-scheme when the theme is system", () => {
    const mql = fakeMatchMedia(false);
    vi.stubGlobal("matchMedia", () => mql);
    render(<ThemeSync accent="green" textSize="default" theme="system" />);
    expect(document.documentElement.dataset["theme"]).toBe("light");
    act(() => {
      mql.emit(true);
    });
    expect(document.documentElement.dataset["theme"]).toBe("dark");
    expect(document.documentElement.style.colorScheme).toBe("dark");
  });

  it("cancels stale applied callbacks across input changes and unmount", () => {
    vi.useFakeTimers();
    try {
      vi.stubGlobal("matchMedia", () => fakeMatchMedia(false));
      const stale = vi.fn();
      const current = vi.fn();
      const unmounted = vi.fn();
      const { rerender, unmount } = render(
        <ThemeSync accent="green" textSize="default" theme="light" onApplied={stale} />,
      );
      rerender(
        <ThemeSync
          accent="green"
          textSize="default"
          theme="light"
          brand="qntx"
          onApplied={current}
        />,
      );
      act(() => {
        vi.advanceTimersByTime(0);
      });
      expect(stale).not.toHaveBeenCalled();
      expect(current).toHaveBeenCalledTimes(1);

      rerender(
        <ThemeSync
          accent="green"
          textSize="default"
          theme="dark"
          brand="qntx"
          onApplied={unmounted}
        />,
      );
      unmount();
      act(() => {
        vi.advanceTimersByTime(0);
      });
      expect(unmounted).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  // @spec SET-ACCENT SET-FONT-SIZE
  it("puts the accent and the text size on the root for the generated token rules", () => {
    vi.stubGlobal("matchMedia", () => fakeMatchMedia(false));
    const { rerender } = render(<ThemeSync accent="blue" textSize="large" theme="light" />);
    expect(document.documentElement.dataset["accent"]).toBe("blue");
    expect(document.documentElement.dataset["textSize"]).toBe("large");
    rerender(<ThemeSync accent="green" textSize="default" theme="light" />);
    expect(document.documentElement.dataset["accent"]).toBe("green");
    expect(document.documentElement.dataset["textSize"]).toBe("default");
  });

  // @spec TOKENS-V2
  it("switches four themes without leaking accent or scope", async () => {
    vi.stubGlobal("matchMedia", () => fakeMatchMedia(false));
    const tree = ({
      brand,
      theme,
      scopedTheme,
    }: {
      brand?: "meowl" | "qntx" | undefined;
      theme: "light" | "dark";
      scopedTheme: "light" | "dark";
    }): ReactElement => (
      <>
        <ThemeSync accent="blue" textSize="default" theme={theme} brand={brand} />
        <ScopedTheme theme={scopedTheme} brand="qntx">
          <ScopedTheme theme={theme}>
            <span data-testid="scope-probe" />
            <HoverCard
              trigger={<span data-testid="portal-trigger">hover</span>}
              content={<span data-testid="portal-overlay">overlay</span>}
              openDelay={0}
            />
          </ScopedTheme>
        </ScopedTheme>
      </>
    );
    const { container, rerender } = render(tree({ theme: "light", scopedTheme: "dark" }));
    expect(document.documentElement.dataset["brand"]).toBe("meowl");
    fireEvent.mouseEnter(screen.getByTestId("portal-trigger").parentElement!);
    await screen.findByTestId("portal-overlay");

    for (const { brand, theme, scopedTheme } of [
      { brand: "meowl", theme: "light", scopedTheme: "dark" },
      { brand: "meowl", theme: "dark", scopedTheme: "light" },
      { brand: "qntx", theme: "light", scopedTheme: "dark" },
      { brand: "qntx", theme: "dark", scopedTheme: "light" },
    ] as const) {
      rerender(tree({ brand, theme, scopedTheme }));
      const root = document.documentElement;
      expect(root.dataset["brand"]).toBe(brand);
      expect(root.dataset["theme"]).toBe(theme);
      expect(root.dataset["accent"]).toBe("blue");
      expect(root.dataset["textSize"]).toBe("default");
      expect(root.style.colorScheme).toBe(theme);
      expect(document.querySelector('meta[name="theme-color"]')?.getAttribute("content")).toBe(
        colors[brand][theme]["bg.canvas"],
      );

      const probe = container.querySelector('[data-testid="scope-probe"]');
      const inner = probe?.parentElement;
      const outer = inner?.parentElement;
      expect(outer?.dataset["theme"]).toBe(scopedTheme);
      expect(outer?.dataset["brand"]).toBe("qntx");
      expect(inner?.dataset["theme"]).toBe(theme);
      expect(inner?.dataset["brand"]).toBe("qntx");
      const portalBoundary = screen
        .getByTestId("portal-overlay")
        .closest<HTMLElement>("[data-theme]");
      expect(portalBoundary?.dataset["theme"]).toBe(theme);
      expect(portalBoundary?.dataset["brand"]).toBe("qntx");
    }
  });
});
