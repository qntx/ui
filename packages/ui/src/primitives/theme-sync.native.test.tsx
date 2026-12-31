import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, render, waitFor } from "@testing-library/react-native";
import { useEffect } from "react";
import type { ReactElement } from "react";
import type * as ReactModule from "react";
import { Appearance, StatusBar } from "react-native";
import { useUniwind } from "uniwind";

import { breakpoints, colors, wide } from "@qntx/ui-tokens";

import { testStrings } from "../../test-support/strings";
import type * as UniwindMock from "../../testing/uniwind";
import { UiProvider } from "../provider/ui-provider";
import { ActionSheet } from "./action-sheet";
import { ScopedTheme } from "./scoped-theme.native";
import { ThemeSync } from "./theme-sync.native";
import type { ThemeSyncTokens } from "./theme-sync.types";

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

const customTokens: ThemeSyncTokens = {
  colors: {
    ...colors,
    native: {
      light: { ...colors.native.light, primary: "#5936B8" },
      dark: { ...colors.native.dark, primary: "#C7B8FF" },
    },
  },
  wide,
  breakpoints,
  accents: {
    copper: { light: "#8A4B16", dark: "#F2A35E" },
    cobalt: {
      light: { solid: "#1F62F0", fg: "#1F62F0", contrast: "#FFFFFF" },
      dark: { solid: "#2C67EC", fg: "#3E7BFF", contrast: "#FFFFFF" },
    },
  },
};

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
    seenThemes = {};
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

  it("follows system until pinned", async () => {
    const { rerender } = await render(<ThemeSync textSize="default" theme="system" />);
    await waitFor(() => {
      expect(events).toContain("uniwind:light");
    });
    expect(listeners).toHaveLength(1);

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

    events = [];
    await rerender(<ThemeSync textSize="default" theme="light" />);
    await waitFor(() => {
      expect(events).toContain("uniwind:light");
    });
    expect(listeners).toHaveLength(0);
    osScheme = "light";
    events = [];
    for (const listener of listeners) {
      listener();
    }
    expect(events).toStrictEqual([]);
  });

  it("system + dark OS clears the override around the read", async () => {
    osScheme = "dark";
    await render(<ThemeSync textSize="default" theme="system" />);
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

  it("explicit dark pins the override to dark and does not subscribe", async () => {
    await render(<ThemeSync textSize="default" theme="dark" />);
    await waitFor(() => {
      expect(events).toStrictEqual([
        "uniwind:dark",
        "appearance:set:dark",
        "statusbar:light-content",
      ]);
    });
    expect(listeners).toHaveLength(0);
  });

  it("explicit light pins the override to light", async () => {
    osScheme = "dark";
    await render(<ThemeSync textSize="default" theme="light" />);
    await waitFor(() => {
      expect(events).toStrictEqual([
        "uniwind:light",
        "appearance:set:light",
        "statusbar:dark-content",
      ]);
    });
  });

  it("switching explicit -> system reads the real OS, not the stale override", async () => {
    const { rerender } = await render(<ThemeSync textSize="default" theme="dark" />);
    await waitFor(() => {
      expect(events).toContain("appearance:set:dark");
    });
    events = [];
    await rerender(<ThemeSync textSize="default" theme="system" />);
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
      <ThemeSync textSize="default" theme="dark" onApplied={onApplied} />,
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
    await rerender(<ThemeSync textSize="default" theme="light" onApplied={onApplied} />);
    // act() may or may not drain the callback's task inside the await; the guarantee is that it
    // runs last, after the apply commit, not synchronously with it.
    await waitFor(() => {
      expect(events.at(-1)).toBe("applied");
    });
    expect(events).toStrictEqual([
      "uniwind:light",
      "appearance:set:light",
      "statusbar:dark-content",
      "applied",
    ]);
    expect(onApplied).toHaveBeenCalledTimes(2);
  });

  it("cancels stale applied callbacks across input changes and unmount", async () => {
    jest.useFakeTimers();
    try {
      const stale = jest.fn();
      const current = jest.fn();
      const unmounted = jest.fn();
      const { rerender, unmount } = await render(
        <ThemeSync textSize="default" theme="light" onApplied={stale} />,
      );
      await rerender(<ThemeSync textSize="default" theme="light" onApplied={current} />);
      await act(() => {
        jest.advanceTimersByTime(0);
      });
      expect(stale).not.toHaveBeenCalled();
      expect(current).toHaveBeenCalledTimes(1);

      await rerender(<ThemeSync textSize="default" theme="dark" onApplied={unmounted} />);
      await unmount();
      await act(() => {
        jest.advanceTimersByTime(0);
      });
      expect(unmounted).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  it("removes the system listener when the theme is pinned", async () => {
    const { rerender } = await render(<ThemeSync textSize="default" theme="system" />);
    expect(listeners).toHaveLength(1);
    await rerender(<ThemeSync textSize="default" theme="dark" />);
    expect(listeners).toHaveLength(0);

    events = [];
    osScheme = "dark";
    for (const listener of listeners) {
      listener();
    }
    expect(events).toStrictEqual([]);
  });

  // @spec TOKENS-V2
  it("switches root and scoped themes without leaking the scope into a sheet", async () => {
    const tree = ({
      theme,
      outerTheme,
      innerTheme,
    }: {
      theme: "light" | "dark";
      outerTheme: "light" | "dark";
      innerTheme: "light" | "dark";
    }): ReactElement => (
      <UiProvider strings={testStrings}>
        <ThemeSync textSize="default" theme={theme} />
        <ScopedTheme theme={outerTheme}>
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
    const waitForRootTheme = async (rootTheme: string): Promise<void> => {
      await waitFor(() => {
        expect(events).toContain(`uniwind:${rootTheme}`);
        expect(seenThemes["after"]).toBe(rootTheme);
      });
    };

    const { rerender } = await render(
      tree({ theme: "dark", outerTheme: "light", innerTheme: "dark" }),
    );
    await waitForRootTheme("dark");

    for (const { theme, outerTheme, innerTheme, statusBar } of [
      {
        theme: "light",
        outerTheme: "dark",
        innerTheme: "light",
        statusBar: "statusbar:dark-content",
      },
      {
        theme: "dark",
        outerTheme: "light",
        innerTheme: "dark",
        statusBar: "statusbar:light-content",
      },
    ] as const) {
      events = [];
      seenThemes = {};
      mockRenderScopedTheme.mockClear();
      await rerender(tree({ theme, outerTheme, innerTheme }));
      await waitForRootTheme(theme);
      expect(events.findLast((event) => event.startsWith("appearance:set:"))).toBe(
        `appearance:set:${theme}`,
      );
      expect(events.findLast((event) => event.startsWith("statusbar:"))).toBe(statusBar);
      expect(seenThemes).toStrictEqual({
        outer: outerTheme,
        inner: innerTheme,
        sheet: theme,
        after: theme,
      });
      expect(
        mockRenderScopedTheme.mock.calls
          .map(([name]) => name)
          .slice(-4)
          .toSorted(),
      ).toStrictEqual([outerTheme, innerTheme, theme, theme].toSorted());
    }
  });

  // @spec SET-ACCENT
  it("writes a known accent and falls back to the built theme primary", async () => {
    mockUpdateCSSVariables.mockReset();
    const { rerender } = await render(
      <ThemeSync accent="copper" textSize="default" theme="dark" tokens={customTokens} />,
    );
    expect(mockUpdateCSSVariables.mock.calls).toStrictEqual([
      [
        "light",
        {
          "--color-accent": "#8A4B16",
          "--color-accent-solid": "#8A4B16",
          "--color-accent-fg": "#8A4B16",
          "--text-color-accent": "#8A4B16",
          "--color-accent-contrast": "#FFFFFF",
        },
      ],
      [
        "dark",
        {
          "--color-accent": "#F2A35E",
          "--color-accent-solid": "#F2A35E",
          "--color-accent-fg": "#F2A35E",
          "--text-color-accent": "#F2A35E",
          "--color-accent-contrast": "#111111",
        },
      ],
    ]);

    await rerender(
      <ThemeSync accent="cobalt" textSize="default" theme="dark" tokens={customTokens} />,
    );
    expect(mockUpdateCSSVariables.mock.calls.slice(2)).toStrictEqual([
      [
        "light",
        {
          "--color-accent": "#1F62F0",
          "--color-accent-solid": "#1F62F0",
          "--color-accent-fg": "#1F62F0",
          "--text-color-accent": "#1F62F0",
          "--color-accent-contrast": "#FFFFFF",
        },
      ],
      [
        "dark",
        {
          "--color-accent": "#2C67EC",
          "--color-accent-solid": "#2C67EC",
          "--color-accent-fg": "#3E7BFF",
          "--text-color-accent": "#3E7BFF",
          "--color-accent-contrast": "#FFFFFF",
        },
      ],
    ]);

    await rerender(
      <ThemeSync accent="missing" textSize="default" theme="dark" tokens={customTokens} />,
    );
    expect(mockUpdateCSSVariables.mock.calls.slice(4)).toStrictEqual([
      [
        "light",
        {
          "--color-accent": "#5936B8",
          "--color-accent-solid": "#5936B8",
          "--color-accent-fg": "#5936B8",
          "--text-color-accent": "#5936B8",
          "--color-accent-contrast": "#FFFFFF",
        },
      ],
      [
        "dark",
        {
          "--color-accent": "#C7B8FF",
          "--color-accent-solid": "#C7B8FF",
          "--color-accent-fg": "#C7B8FF",
          "--text-color-accent": "#C7B8FF",
          "--color-accent-contrast": "#111111",
        },
      ],
    ]);
  });
});
