import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { testStrings } from "../../test-support/strings";
import { NavigationContext } from "../platform/navigation";
import type { Navigation } from "../platform/navigation";
import { UiProvider } from "../provider/ui-provider";
import { MenuButton } from "./menu-button";
import type { MenuItem } from "./menu.types";

const NAV: Navigation = {
  push: () => undefined,
  replace: () => undefined,
  setSearch: vi.fn(),
  back: () => undefined,
  canGoBack: () => true,
  preload: () => undefined,
  home: () => undefined,
  pushOverlay: () => () => undefined,
};

function stubBreakpoint(width: number): void {
  vi.stubGlobal("matchMedia", (query: string) => {
    const match = /\(min-width:\s*(\d+)px\)/.exec(query);
    const px = match === null ? 0 : Number(match[1]);
    return {
      matches: width >= px,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      onchange: null,
      dispatchEvent: () => false,
    };
  });
}

const onShare = vi.fn();
const onDelete = vi.fn();
const ITEMS: ReadonlyArray<MenuItem> = [
  { key: "share", label: "Share", onSelect: onShare },
  { key: "delete", label: "Delete", destructive: true, onSelect: onDelete },
];

const PAGE_ITEMS: ReadonlyArray<MenuItem> = [
  {
    key: "theme",
    label: "Theme",
    submenu: [
      { key: "light", label: "Light", selected: true, onSelect: vi.fn() },
      { key: "dark", label: "Dark", selected: false, onSelect: vi.fn() },
    ],
  },
  { key: "copy", label: "Copy", onSelect: vi.fn() },
];

function renderMenu(items: ReadonlyArray<MenuItem> = ITEMS): ReactElement {
  return (
    <UiProvider strings={testStrings}>
      <NavigationContext value={NAV}>
        <MenuButton trigger={<span>⋯</span>} accessibilityLabel="More actions" items={items} />
      </NavigationContext>
    </UiProvider>
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  onShare.mockClear();
  onDelete.mockClear();
});

describe("MenuButton (web, wide)", () => {
  it("opens a card-menu panel with no separators and fires onSelect", async () => {
    stubBreakpoint(1280);
    render(renderMenu());
    fireEvent.click(screen.getByRole("button", { name: "More actions" }));
    const menu = await screen.findByRole("menu");
    expect(menu).not.toBeNull();
    // The panel draws no section separators.
    expect(menu.querySelectorAll("[role=separator]")).toHaveLength(0);
    const destructive = screen.getByRole("menuitem", { name: "Delete" });
    expect(destructive.className).toContain("text-danger");
    fireEvent.click(destructive);
    expect(onDelete).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(screen.queryByRole("menu")).toBeNull();
    });
  });

  it("swaps a submenu's children into the same panel behind a Back row", async () => {
    stubBreakpoint(1280);
    const onChild = vi.fn();
    const items: ReadonlyArray<MenuItem> = [
      {
        key: "theme",
        label: "Theme",
        testID: "menu-item-theme",
        submenu: [
          { key: "light", label: "Light", selected: true, onSelect: vi.fn() },
          { key: "dark", label: "Dark", selected: false, onSelect: onChild },
        ],
      },
      { key: "copy", label: "Copy", onSelect: vi.fn() },
    ];
    render(renderMenu(items));
    fireEvent.click(screen.getByRole("button", { name: "More actions" }));
    await screen.findByRole("menu");
    // No fly-out trigger semantics: the parent is a plain row inside the same menu.
    expect(screen.getByRole("menuitem", { name: "Copy" })).not.toBeNull();
    fireEvent.click(screen.getByRole("menuitem", { name: "Theme" }));
    // Same menu element swaps to the child page — no second menu appears.
    await expect(screen.findAllByRole("menu")).resolves.toHaveLength(1);
    expect(screen.queryByRole("menuitem", { name: "Copy" })).toBeNull();
    const back = screen.getByTestId("menu-back");
    expect(back).not.toBeNull();
    const child = screen.getByRole("menuitemradio", { name: "Dark" });
    fireEvent.click(child);
    expect(onChild).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(screen.queryByRole("menu")).toBeNull();
    });
    // Reopen, go to the page and back: the root list returns.
    fireEvent.click(screen.getByRole("button", { name: "More actions" }));
    await screen.findByRole("menu");
    fireEvent.click(screen.getByRole("menuitem", { name: "Theme" }));
    fireEvent.click(await screen.findByTestId("menu-back"));
    expect(screen.getByRole("menuitem", { name: "Copy" })).not.toBeNull();
  });

  it("highlights no row when the panel opens on a pointer click", async () => {
    stubBreakpoint(1280);
    render(renderMenu());
    // A real pointer press: mousedown opens the panel with no forced row highlight.
    const trigger = screen.getByRole("button", { name: "More actions" });
    fireEvent.mouseDown(trigger, { detail: 1 });
    fireEvent.mouseUp(trigger);
    fireEvent.click(trigger, { detail: 1 });
    const menu = await screen.findByRole("menu");
    // Opening follows Base UI's own focus behaviour; no row is force-focused or highlighted.
    expect(menu.querySelector("[data-highlighted]")).toBeNull();
    expect(document.activeElement).not.toBe(screen.getByRole("menuitem", { name: "Share" }));
    expect(document.activeElement).not.toBe(screen.getByRole("menuitem", { name: "Delete" }));
  });

  it("focuses the Back row when a submenu parent opens from the keyboard", async () => {
    stubBreakpoint(1280);
    render(renderMenu(PAGE_ITEMS));
    fireEvent.click(screen.getByRole("button", { name: "More actions" }));
    await screen.findByRole("menu");
    fireEvent.keyDown(screen.getByRole("menuitem", { name: "Theme" }), { key: "Enter" });
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByTestId("menu-back"));
    });
  });

  it("returns focus to the first root row when Back is pressed from the keyboard", async () => {
    stubBreakpoint(1280);
    render(renderMenu(PAGE_ITEMS));
    fireEvent.click(screen.getByRole("button", { name: "More actions" }));
    await screen.findByRole("menu");
    fireEvent.keyDown(screen.getByRole("menuitem", { name: "Theme" }), { key: "Enter" });
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByTestId("menu-back"));
    });
    fireEvent.keyDown(screen.getByTestId("menu-back"), { key: "Enter" });
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Theme" }));
    });
  });
});

describe("MenuButton (web, base breakpoint)", () => {
  it("opens the action sheet instead of a popover", async () => {
    stubBreakpoint(320);
    render(renderMenu());
    fireEvent.click(screen.getByRole("button", { name: "More actions" }));
    // Sheet rows are plain pressables, not menuitems — no Base UI menu appears.
    expect(screen.queryByRole("menu")).toBeNull();
    const row = await screen.findByTestId("action-sheet-cancel");
    expect(row).not.toBeNull();
    fireEvent.click(screen.getByText("Delete"));
    // The sheet defers the action until its own dismissal settles.
    await waitFor(() => {
      expect(onDelete).toHaveBeenCalledTimes(1);
    });
  });
});
