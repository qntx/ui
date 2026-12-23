import { act, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { colors } from "@qntx/ui-tokens";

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
});
