import { act, fireEvent, render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { breakpoints, colors, wide } from "@qntx/ui-tokens";

import { HoverCard } from "./hover-card.web";
import { ScopedTheme } from "./scoped-theme.web";
import type { ThemeSyncTokens } from "./theme-sync.types";
import { ThemeSync } from "./theme-sync.web";

type Mql = MediaQueryList & { emit: (matches: boolean) => void };

function fakeMatchMedia(initial: boolean, media = "(prefers-color-scheme: dark)"): Mql {
  const listeners = new Set<EventListener>();
  const mql = {
    media,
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

const routeMatchMedia = (system: Mql, width: Mql) => (query: string) =>
  query === width.media ? width : system;

const firstPaintSource = (html: string): string => {
  const source = /<script>([\s\S]*)<\/script>/.exec(html)?.[1];
  if (source === undefined) {
    throw new Error("ThemeSync server markup has no first-paint script");
  }
  return source;
};

const customTokens: ThemeSyncTokens = {
  colors: {
    ...colors,
    web: {
      light: { ...colors.web.light, "bg.canvas": "#F7F4EE", primary: "#5936B8" },
      dark: { ...colors.web.dark, "bg.canvas": "#101614", primary: "#C7B8FF" },
    },
  },
  wide,
  breakpoints,
  accents: {
    copper: { light: "#8A4B16", dark: "#F2A35E" },
  },
};

describe("ThemeSync (web)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete document.documentElement.dataset["theme"];
    delete document.documentElement.dataset["accent"];
    delete document.documentElement.dataset["textSize"];
    delete document.documentElement.dataset["brand"];
    document.documentElement.style.colorScheme = "";
    document.querySelector('meta[name="theme-color"]')?.remove();
  });

  it("sets data-theme, color-scheme and the neutral theme-color meta", () => {
    vi.stubGlobal("matchMedia", () => fakeMatchMedia(true));
    render(<ThemeSync textSize="default" theme="dark" />);
    expect(document.documentElement.dataset["theme"]).toBe("dark");
    expect(document.documentElement.dataset["brand"]).toBeUndefined();
    expect(document.documentElement.style.colorScheme).toBe("dark");
    const meta = document.querySelector('meta[name="theme-color"]');
    expect(meta?.getAttribute("content")).toBe(colors.web.dark["bg.canvas"]);
  });

  it("follows system until pinned", () => {
    const mql = fakeMatchMedia(false);
    vi.stubGlobal("matchMedia", () => mql);
    const { rerender } = render(<ThemeSync textSize="default" theme="system" />);
    expect(document.documentElement.dataset["theme"]).toBe("light");
    act(() => {
      mql.emit(true);
    });
    expect(document.documentElement.dataset["theme"]).toBe("dark");
    expect(document.documentElement.style.colorScheme).toBe("dark");

    rerender(<ThemeSync textSize="default" theme="light" />);
    expect(document.documentElement.dataset["theme"]).toBe("light");
    act(() => {
      mql.emit(false);
    });
    expect(document.documentElement.dataset["theme"]).toBe("light");
  });

  it("cancels stale applied callbacks across input changes and unmount", () => {
    vi.useFakeTimers();
    try {
      vi.stubGlobal("matchMedia", () => fakeMatchMedia(false));
      const stale = vi.fn();
      const current = vi.fn();
      const unmounted = vi.fn();
      const { rerender, unmount } = render(
        <ThemeSync textSize="default" theme="light" onApplied={stale} />,
      );
      rerender(<ThemeSync textSize="default" theme="light" onApplied={current} />);
      act(() => {
        vi.advanceTimersByTime(0);
      });
      expect(stale).not.toHaveBeenCalled();
      expect(current).toHaveBeenCalledTimes(1);

      rerender(<ThemeSync textSize="default" theme="dark" onApplied={unmounted} />);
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
  it("writes a known accent and falls back to primary for an unknown one", () => {
    vi.stubGlobal("matchMedia", () => fakeMatchMedia(false));
    const { rerender } = render(
      <ThemeSync accent="copper" textSize="large" theme="light" tokens={customTokens} />,
    );
    expect(document.documentElement.dataset["accent"]).toBe("copper");
    expect(document.documentElement.dataset["textSize"]).toBe("large");
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute("content")).toBe(
      "#F7F4EE",
    );

    rerender(<ThemeSync accent="missing" textSize="default" theme="dark" tokens={customTokens} />);
    expect(document.documentElement.dataset["accent"]).toBeUndefined();
    expect(document.documentElement.dataset["textSize"]).toBe("default");
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute("content")).toBe(
      "#101614",
    );
  });

  it("applies copper and larger text before hydration", () => {
    const system = fakeMatchMedia(true);
    const width = fakeMatchMedia(false, `(min-width: ${breakpoints.sm}px)`);
    vi.stubGlobal("matchMedia", routeMatchMedia(system, width));
    const tokens = {
      ...customTokens,
      wide: { light: { "bg.canvas": "#FFFFFF" }, dark: { "bg.canvas": "#171717" } },
    };
    for (const [accent, selected] of [
      ["copper", "copper"],
      ["missing", undefined],
      [undefined, undefined],
    ] as const) {
      for (const [isWide, canvas] of [
        [false, "#101614"],
        [true, "#171717"],
      ] as const) {
        width.emit(isWide);
        const html = renderToString(
          <ThemeSync textSize="larger" theme="system" accent={accent} tokens={tokens} />,
        );
        // oxlint-disable-next-line eslint/no-new-func, typescript/no-implied-eval -- run the actual server script before mounting React.
        new Function(firstPaintSource(html))();
        const root = document.documentElement;
        expect(root.dataset["theme"]).toBe("dark");
        expect(root.style.colorScheme).toBe("dark");
        expect(root.dataset["accent"]).toBe(selected);
        expect(root.dataset["textSize"]).toBe("larger");
        expect(document.querySelector('meta[name="theme-color"]')?.getAttribute("content")).toBe(
          canvas,
        );
      }
    }
  });

  it("keeps script delimiters out of first-paint data", () => {
    const key = "</script><script>alert(1)</script>";
    const tokens = { ...customTokens, accents: { [key]: { light: "#171717", dark: "#F5F5F5" } } };
    const html = renderToString(
      <ThemeSync theme="light" accent={key} textSize="large" tokens={tokens} />,
    );
    expect(firstPaintSource(html)).not.toContain("<");
    vi.stubGlobal("matchMedia", () => fakeMatchMedia(false));
    // oxlint-disable-next-line eslint/no-new-func, typescript/no-implied-eval -- exercise the encoded server output.
    new Function(firstPaintSource(html))();
    expect(document.documentElement.dataset["accent"]).toBe(key);
  });

  it("keeps a dark system first paint through delayed hydration", () => {
    const system = fakeMatchMedia(true);
    const width = fakeMatchMedia(false, `(min-width: ${breakpoints.sm}px)`);
    vi.stubGlobal("matchMedia", routeMatchMedia(system, width));
    const element = <ThemeSync textSize="default" theme="system" />;
    const html = renderToString(element);
    const source = firstPaintSource(html);
    expect(source).toContain("prefers-color-scheme");
    // oxlint-disable-next-line eslint/no-new-func, typescript/no-implied-eval -- executes the exact static script the browser runs before hydration
    new Function(source)();
    expect(document.documentElement.dataset["theme"]).toBe("dark");
    expect(document.documentElement.style.colorScheme).toBe("dark");

    const container = document.createElement("div");
    container.innerHTML = html;
    document.body.append(container);
    let root: ReturnType<typeof hydrateRoot> | undefined;
    act(() => {
      root = hydrateRoot(container, element);
    });
    expect(document.documentElement.dataset["theme"]).toBe("dark");
    expect(document.documentElement.style.colorScheme).toBe("dark");
    act(() => {
      root?.unmount();
    });
    container.remove();
  });

  it("keeps an explicit light pin on a dark OS through hydration", () => {
    const system = fakeMatchMedia(true);
    const width = fakeMatchMedia(false, `(min-width: ${breakpoints.sm}px)`);
    vi.stubGlobal("matchMedia", routeMatchMedia(system, width));
    const element = <ThemeSync textSize="default" theme="light" />;
    const html = renderToString(element);
    const source = firstPaintSource(html);
    // oxlint-disable-next-line eslint/no-new-func, typescript/no-implied-eval -- executes the exact static script the browser runs before hydration
    new Function(source)();
    expect(document.documentElement.dataset["theme"]).toBe("light");

    const container = document.createElement("div");
    container.innerHTML = html;
    document.body.append(container);
    let root: ReturnType<typeof hydrateRoot> | undefined;
    act(() => {
      root = hydrateRoot(container, element);
    });
    expect(document.documentElement.dataset["theme"]).toBe("light");
    act(() => {
      root?.unmount();
    });
    container.remove();
  });

  it("synchronizes theme-color across the wide breakpoint", () => {
    const system = fakeMatchMedia(false);
    const width = fakeMatchMedia(false, `(min-width: ${breakpoints.sm}px)`);
    vi.stubGlobal("matchMedia", routeMatchMedia(system, width));
    const wideTokens: ThemeSyncTokens = {
      ...customTokens,
      wide: {
        light: { "bg.canvas": "#FFFFFF" },
        dark: { "bg.canvas": "#171717" },
      },
    };
    render(<ThemeSync textSize="default" theme="light" tokens={wideTokens} />);
    const meta = document.querySelector('meta[name="theme-color"]');
    expect(meta?.getAttribute("content")).toBe("#F7F4EE");
    act(() => {
      width.emit(true);
    });
    expect(meta?.getAttribute("content")).toBe("#FFFFFF");
    act(() => {
      width.emit(false);
    });
    expect(meta?.getAttribute("content")).toBe("#F7F4EE");
  });

  // @spec TOKENS-V2
  it("switches root and scoped themes without leaking the scope into portals", async () => {
    vi.stubGlobal("matchMedia", () => fakeMatchMedia(false));
    const tree = ({
      theme,
      scopedTheme,
    }: {
      theme: "light" | "dark";
      scopedTheme: "light" | "dark";
    }): ReactElement => (
      <>
        <ThemeSync textSize="default" theme={theme} />
        <ScopedTheme theme={scopedTheme}>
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
    fireEvent.mouseEnter(screen.getByTestId("portal-trigger").parentElement!);
    await screen.findByTestId("portal-overlay");

    for (const { theme, scopedTheme } of [
      { theme: "light", scopedTheme: "dark" },
      { theme: "dark", scopedTheme: "light" },
    ] as const) {
      rerender(tree({ theme, scopedTheme }));
      const root = document.documentElement;
      expect(root.dataset["theme"]).toBe(theme);
      expect(root.dataset["brand"]).toBeUndefined();
      expect(root.dataset["textSize"]).toBe("default");
      expect(root.style.colorScheme).toBe(theme);
      expect(document.querySelector('meta[name="theme-color"]')?.getAttribute("content")).toBe(
        colors.web[theme]["bg.canvas"],
      );

      const probe = container.querySelector('[data-testid="scope-probe"]');
      const inner = probe?.parentElement;
      const outer = inner?.parentElement;
      expect(outer?.dataset["theme"]).toBe(scopedTheme);
      expect(outer?.dataset["brand"]).toBeUndefined();
      expect(inner?.dataset["theme"]).toBe(theme);
      expect(inner?.dataset["brand"]).toBeUndefined();
      const portalBoundary = screen
        .getByTestId("portal-overlay")
        .closest<HTMLElement>("[data-theme]");
      expect(portalBoundary?.dataset["theme"]).toBe(theme);
      expect(portalBoundary?.dataset["brand"]).toBeUndefined();
    }
  });
});
