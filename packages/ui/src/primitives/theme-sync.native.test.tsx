import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, render, waitFor } from "@testing-library/react-native";
import { useEffect } from "react";
import type * as ReactModule from "react";
import { Appearance, StatusBar } from "react-native";
import { useUniwind } from "uniwind";

import type * as UniwindMock from "../../testing/uniwind";
import { UiProvider } from "../provider/ui-provider";
import { ActionSheet } from "./action-sheet";
import { ScopedTheme } from "./scoped-theme.native";
import { ThemeSync } from "./theme-sync.native";

const mockSetTheme = jest.fn<(theme: string) => void>();
const mockRenderScopedTheme = jest.fn<(theme: string) => void>();
const mockUpdateCSSVariables =
  jest.fn<(theme: string, variables: Record<string, string>) => void>();

let seenThemes: Record<string, string> = {};

function ThemeProbe({ id }: { id: string }): ReactModule.ReactNode {
  const { theme } = useUniwind();
  useEffect(() => {
    seenThemes[id] = theme;
  }, [id, theme]);
  return null;
}

jest.mock("uniwind", () => {
  const React = jest.requireActual<typeof ReactModule>("react");
  let rootTheme = "light";
  const listeners = new Set<() => void>();
  const ThemeContext = React.createContext<{ theme: string } | undefined>(undefined);
  const subscribe = (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };
  return {
    ...jest.requireActual<typeof UniwindMock>("../../testing/uniwind"),
    Uniwind: {
      setTheme: (theme: string) => {
        rootTheme = theme;
        mockSetTheme(theme);
        for (const listener of listeners) {
          listener();
        }
      },
      updateCSSVariables: (theme: string, variables: Record<string, string>) =>
        mockUpdateCSSVariables(theme, variables),
    },
    useUniwind: () => {
      const scoped = React.use(ThemeContext);
      const theme = React.useSyncExternalStore(subscribe, () => rootTheme);
      return scoped ?? { theme };
    },
    ScopedTheme: ({ theme, children }: { theme: string; children?: ReactModule.ReactNode }) => {
      mockRenderScopedTheme(theme);
      return React.createElement(ThemeContext, { value: { theme } }, children);
    },
  };
});

describe("ThemeSync (native)", () => {
  // A faithful stand-in for the real modules: Appearance keeps an override that shadows the OS
  // scheme until "unspecified" clears it, and Uniwind.setTheme forces the override for adaptive
  // themes ("light"/"dark") while registered custom themes release it (config.common.js).
  let osScheme: "light" | "dark";
  let override: "light" | "dark" | undefined;
  let events: string[];
  let listeners: Array<() => void>;

  beforeEach(() => {
    osScheme = "light";
    override = undefined;
    events = [];
    listeners = [];
    mockSetTheme.mockReset();
    mockRenderScopedTheme.mockReset();
    mockUpdateCSSVariables.mockReset();
    mockSetTheme.mockImplementation((theme) => {
      events.push(`uniwind:${theme}`);
      Appearance.setColorScheme(theme === "light" || theme === "dark" ? theme : "unspecified");
    });
    jest.spyOn(Appearance, "getColorScheme").mockImplementation(() => {
      events.push("appearance:get");
      return override ?? osScheme;
    });
    jest.spyOn(Appearance, "setColorScheme").mockImplementation((scheme) => {
      events.push(`appearance:set:${scheme}`);
      override = scheme === "unspecified" || scheme === "auto" ? undefined : scheme;
    });
    jest.spyOn(Appearance, "addChangeListener").mockImplementation((cb) => {
      const listener = (): void => {
        cb({ colorScheme: override ?? osScheme });
      };
      listeners.push(listener);
      return {
        remove: jest.fn(() => {
          listeners = listeners.filter((entry) => entry !== listener);
        }),
      };
    });
    jest.spyOn(StatusBar, "setBarStyle").mockImplementation((style) => {
      events.push(`statusbar:${style}`);
    });
  });

  it("system + dark OS clears the override around the read", async () => {
    osScheme = "dark";
    await render(<ThemeSync accent="green" textSize="default" theme="system" />);
    await waitFor(() => {
      expect(events).toStrictEqual([
        "appearance:set:unspecified",
        "appearance:get",
        "uniwind:dark",
        "appearance:set:dark",
        "appearance:set:unspecified",
        "statusbar:light-content",
      ]);
    });
    expect(listeners).toHaveLength(1);
  });

  it("system + light OS resolves light and still follows a later OS change", async () => {
    await render(<ThemeSync accent="green" textSize="default" theme="system" />);
    await waitFor(() => {
      expect(events).toContain("uniwind:light");
    });
    // uniwind:light forced the override to "light"; our code must have released it for the next
    // OS change to be observable.
    osScheme = "dark";
    events = [];
    for (const listener of listeners) {
      listener();
    }
    expect(events).toStrictEqual([
      "appearance:set:unspecified",
      "appearance:get",
      "uniwind:dark",
      "appearance:set:dark",
      "appearance:set:unspecified",
      "statusbar:light-content",
    ]);
  });

  it("explicit dark pins the override to dark and does not subscribe", async () => {
    await render(<ThemeSync accent="green" textSize="default" theme="dark" />);
    await waitFor(() => {
      expect(events).toStrictEqual([
        "uniwind:dark",
        "appearance:set:dark",
        "appearance:set:dark",
        "statusbar:light-content",
      ]);
    });
    expect(listeners).toHaveLength(0);
  });

  it("explicit light pins the override to light", async () => {
    osScheme = "dark";
    await render(<ThemeSync accent="green" textSize="default" theme="light" />);
    await waitFor(() => {
      expect(events).toStrictEqual([
        "uniwind:light",
        "appearance:set:light",
        "appearance:set:light",
        "statusbar:dark-content",
      ]);
    });
  });

  it("switching explicit -> system reads the real OS, not the stale override", async () => {
    const { rerender } = await render(<ThemeSync accent="green" textSize="default" theme="dark" />);
    await waitFor(() => {
      expect(events).toContain("appearance:set:dark");
    });
    events = [];
    await rerender(<ThemeSync accent="green" textSize="default" theme="system" />);
    await waitFor(() => {
      expect(events).toContain("uniwind:light");
    });
    expect(events.slice(0, 2)).toStrictEqual(["appearance:set:unspecified", "appearance:get"]);
  });

  it("reports onApplied on the next task, after the theme has applied", async () => {
    const onApplied = jest.fn(() => {
      events.push("applied");
    });
    const { rerender } = await render(
      <ThemeSync accent="green" textSize="default" theme="dark" onApplied={onApplied} />,
    );
    // The theme applies in the commit itself; the callback's task may or may not have drained
    // inside act(), so "applied" is only ever allowed as the tail of the event list.
    const committed = events.filter((event) => event !== "applied");
    expect(committed.at(-1)).toBe("statusbar:light-content");
    expect([-1, committed.length]).toContain(events.indexOf("applied"));
    await waitFor(() => {
      expect(onApplied).toHaveBeenCalledTimes(1);
    });
    events = [];
    await rerender(
      <ThemeSync accent="green" textSize="default" theme="light" onApplied={onApplied} />,
    );
    // act() may or may not drain the callback's task inside the await; the guarantee is that it
    // runs last, after the apply commit, not synchronously with it.
    await waitFor(() => {
      expect(events.at(-1)).toBe("applied");
    });
    expect(events).toStrictEqual([
      "uniwind:light",
      "appearance:set:light",
      "appearance:set:light",
      "statusbar:dark-content",
      "applied",
    ]);
    expect(onApplied).toHaveBeenCalledTimes(2);
  });

  it("cancels stale applied callbacks across brand changes and unmount", async () => {
    jest.useFakeTimers();
    try {
      const stale = jest.fn();
      const current = jest.fn();
      const unmounted = jest.fn();
      const { rerender, unmount } = await render(
        <ThemeSync accent="green" textSize="default" theme="light" onApplied={stale} />,
      );
      await rerender(
        <ThemeSync
          accent="green"
          textSize="default"
          theme="light"
          brand="qntx"
          onApplied={current}
        />,
      );
      await act(() => {
        jest.advanceTimersByTime(0);
      });
      expect(stale).not.toHaveBeenCalled();
      expect(current).toHaveBeenCalledTimes(1);

      await rerender(
        <ThemeSync
          accent="green"
          textSize="default"
          theme="dark"
          brand="qntx"
          onApplied={unmounted}
        />,
      );
      await unmount();
      await act(() => {
        jest.advanceTimersByTime(0);
      });
      expect(unmounted).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  it("removes the system listener when leaving QNTX system mode", async () => {
    const { rerender } = await render(
      <ThemeSync accent="green" textSize="default" theme="system" brand="qntx" />,
    );
    expect(listeners).toHaveLength(1);
    await rerender(<ThemeSync accent="green" textSize="default" theme="dark" brand="meowl" />);
    expect(listeners).toHaveLength(0);

    events = [];
    osScheme = "dark";
    for (const listener of listeners) {
      listener();
    }
    expect(events).toStrictEqual([]);
  });

  // @spec TOKENS-V2
  it("switches four themes without leaking accent or scope", async () => {
    const tree = ({
      brand,
      theme,
      outerBrand,
      innerTheme,
      accent = "green",
    }: {
      brand?: "meowl" | "qntx" | undefined;
      theme: "light" | "dark";
      outerBrand: "meowl" | "qntx";
      innerTheme: "light" | "dark";
      accent?: "green" | "graphite";
    }) => {
      return (
        <UiProvider>
          <ThemeSync accent={accent} textSize="default" theme={theme} brand={brand} />
          <ScopedTheme theme={theme} brand={outerBrand}>
            <ThemeProbe id="outer" />
            <ScopedTheme theme={innerTheme}>
              <ThemeProbe id="inner" />
            </ScopedTheme>
            <ActionSheet
              open
              onOpenChange={() => undefined}
              title="Actions"
              header={<ThemeProbe id="sheet" />}
              items={[{ key: "reply", label: "Reply", onSelect: () => undefined }]}
            />
          </ScopedTheme>
          <ThemeProbe id="after" />
        </UiProvider>
      );
    };
    const waitForRootTheme = async (rootTheme: string): Promise<void> => {
      await waitFor(() => {
        expect(events).toContain(`uniwind:${rootTheme}`);
        expect(seenThemes["after"]).toBe(rootTheme);
      });
    };

    const { rerender } = await render(
      tree({ theme: "dark", outerBrand: "qntx", innerTheme: "light" }),
    );
    await waitForRootTheme("dark");

    for (const {
      brand,
      theme,
      rootTheme,
      outerBrand,
      innerTheme,
      outerScopedTheme,
      innerScopedTheme,
      statusBar,
    } of [
      {
        brand: "meowl",
        theme: "light",
        rootTheme: "light",
        outerBrand: "qntx",
        innerTheme: "dark",
        outerScopedTheme: "qntx-light",
        innerScopedTheme: "qntx-dark",
        statusBar: "statusbar:dark-content",
      },
      {
        brand: "meowl",
        theme: "dark",
        rootTheme: "dark",
        outerBrand: "qntx",
        innerTheme: "light",
        outerScopedTheme: "qntx-dark",
        innerScopedTheme: "qntx-light",
        statusBar: "statusbar:light-content",
      },
      {
        brand: "qntx",
        theme: "light",
        rootTheme: "qntx-light",
        outerBrand: "meowl",
        innerTheme: "dark",
        outerScopedTheme: "light",
        innerScopedTheme: "dark",
        statusBar: "statusbar:dark-content",
      },
      {
        brand: "qntx",
        theme: "dark",
        rootTheme: "qntx-dark",
        outerBrand: "meowl",
        innerTheme: "light",
        outerScopedTheme: "dark",
        innerScopedTheme: "light",
        statusBar: "statusbar:light-content",
      },
    ] as const) {
      events = [];
      seenThemes = {};
      mockRenderScopedTheme.mockClear();
      await rerender(tree({ brand, theme, outerBrand, innerTheme }));
      await waitForRootTheme(rootTheme);
      expect(events.findLast((event) => event.startsWith("appearance:set:"))).toBe(
        `appearance:set:${theme}`,
      );
      expect(events.findLast((event) => event.startsWith("statusbar:"))).toBe(statusBar);
      expect(seenThemes).toStrictEqual({
        outer: outerScopedTheme,
        inner: innerScopedTheme,
        sheet: rootTheme,
        after: rootTheme,
      });
      expect(
        mockRenderScopedTheme.mock.calls
          .map(([name]) => name)
          .slice(-4)
          .toSorted(),
      ).toStrictEqual([outerScopedTheme, innerScopedTheme, rootTheme, rootTheme].toSorted());
    }

    mockUpdateCSSVariables.mockClear();
    await rerender(
      tree({
        brand: "qntx",
        theme: "dark",
        outerBrand: "meowl",
        innerTheme: "light",
        accent: "graphite",
      }),
    );
    expect(mockUpdateCSSVariables.mock.calls).toStrictEqual([
      ["light", { "--color-accent": "#6E6E73" }],
      ["dark", { "--color-accent": "#98989D" }],
    ]);
    await rerender(
      tree({
        brand: "qntx",
        theme: "dark",
        outerBrand: "meowl",
        innerTheme: "light",
        accent: "green",
      }),
    );
    expect(mockUpdateCSSVariables.mock.calls.slice(2)).toStrictEqual([
      ["light", { "--color-accent": "#008932" }],
      ["dark", { "--color-accent": "#30D158" }],
    ]);
  });

  // @spec SET-ACCENT
  it("writes the accent variable of both themes and rewrites it on change", async () => {
    mockUpdateCSSVariables.mockReset();
    const { rerender } = await render(<ThemeSync accent="green" textSize="default" theme="dark" />);
    expect(mockUpdateCSSVariables.mock.calls).toStrictEqual([
      ["light", { "--color-accent": "#008932" }],
      ["dark", { "--color-accent": "#30D158" }],
    ]);
    await rerender(<ThemeSync accent="graphite" textSize="default" theme="dark" />);
    expect(mockUpdateCSSVariables.mock.calls.slice(2)).toStrictEqual([
      ["light", { "--color-accent": "#6E6E73" }],
      ["dark", { "--color-accent": "#98989D" }],
    ]);
  });
});
