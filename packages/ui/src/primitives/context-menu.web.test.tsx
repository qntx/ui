import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { testStrings } from "../../test-support/strings";
import { NavigationContext } from "../platform/navigation";
import type { Navigation } from "../platform/navigation";
import { UiProvider } from "../provider/ui-provider";
import { ContextMenu } from "./context-menu";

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

const ITEMS = [
  { key: "copy", label: "Copy handle", onSelect: vi.fn() },
  { key: "share", label: "Share profile", onSelect: vi.fn() },
];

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

function renderMenu(onPress?: () => void): ReactElement {
  return (
    <UiProvider strings={testStrings}>
      <NavigationContext value={NAV}>
        <ContextMenu
          feedback="control"
          accessibilityLabel="Identity"
          items={ITEMS}
          onPress={onPress}
        >
          <span>dev@example.test</span>
        </ContextMenu>
      </NavigationContext>
    </UiProvider>
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  for (const item of ITEMS) {
    item.onSelect.mockClear();
  }
});

describe("ContextMenu (web)", () => {
  it("opens the popup at the pointer on right-click and fires the item", async () => {
    stubBreakpoint(1280);
    render(renderMenu());
    fireEvent.contextMenu(screen.getByRole("button", { name: "Identity" }));
    const menu = await screen.findByRole("menu");
    expect(menu).not.toBeNull();
    fireEvent.click(screen.getByRole("menuitem", { name: "Copy handle" }));
    expect(ITEMS[0]?.onSelect).toHaveBeenCalledTimes(1);
  });

  it("forwards clicks to onPress without opening the popup", () => {
    stubBreakpoint(1280);
    const onPress = vi.fn();
    render(renderMenu(onPress));
    fireEvent.click(screen.getByRole("button", { name: "Identity" }));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("opens the bottom sheet on small screens", async () => {
    stubBreakpoint(360);
    render(renderMenu());
    fireEvent.contextMenu(screen.getByRole("button", { name: "Identity" }));
    const item = await screen.findByRole("menuitem", { name: "Copy handle" });
    fireEvent.click(item);
    // The sheet runs the selection after its dismiss animation.
    await waitFor(() => {
      expect(ITEMS[0]?.onSelect).toHaveBeenCalledTimes(1);
    });
  });
});
