import { render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { NavigationContext } from "../platform/navigation";
import type { Navigation } from "../platform/navigation";
import { UiProvider } from "../provider/ui-provider";
import { ActionSheet } from "./action-sheet";
import { ScopedTheme } from "./scoped-theme.web";
import { Sheet } from "./sheet.web";

function makeNavigation(): Navigation {
  return {
    push: vi.fn(),
    replace: vi.fn(),
    setSearch: vi.fn(),
    back: vi.fn(),
    canGoBack: vi.fn(() => true),
    preload: vi.fn(),
    home: vi.fn(),
    pushOverlay: vi.fn((_onBack: () => void) => () => undefined),
  };
}

function Harness({ align }: { align?: "start" | "center" | undefined }): ReactElement {
  const [open, setOpen] = useState(true);
  return (
    <UiProvider>
      <NavigationContext value={makeNavigation()}>
        <ActionSheet
          open={open}
          onOpenChange={setOpen}
          title="Delete 1 chat"
          {...(align === undefined ? {} : { align })}
          items={[
            {
              key: "delete",
              label: "Delete for me",
              destructive: true,
              onSelect: () => undefined,
              testID: "action-delete",
            },
          ]}
        />
      </NavigationContext>
    </UiProvider>
  );
}

function OwnershipHarness(): ReactElement {
  const [open, setOpen] = useState(true);
  return (
    <UiProvider>
      <NavigationContext value={makeNavigation()}>
        <ScopedTheme theme="dark" brand="qntx">
          <ActionSheet
            open={open}
            onOpenChange={setOpen}
            title="Actions"
            items={[
              {
                key: "reply",
                label: "Reply",
                onSelect: () => undefined,
                testID: "root-action",
              },
            ]}
          />
          <Sheet open onOpenChange={() => undefined} title="Local sheet">
            <span data-testid="local-sheet-body">local</span>
          </Sheet>
        </ScopedTheme>
      </NavigationContext>
    </UiProvider>
  );
}

describe("ActionSheet (web)", () => {
  afterEach(() => {
    delete document.documentElement.dataset["brand"];
    delete document.documentElement.dataset["theme"];
  });

  it("left-aligns action labels in the default menu style", () => {
    render(<Harness />);
    const label = screen.getByText("Delete for me");
    expect(label.className).not.toContain("text-center");
  });

  it("centres every action label like an iOS confirmation in center mode", () => {
    render(<Harness align="center" />);
    const label = screen.getByText("Delete for me");
    expect(label.className).toContain("text-center");
  });

  it("portals root-owned action sheets at the root pair and ordinary sheets at the scope", () => {
    document.documentElement.dataset["brand"] = "meowl";
    document.documentElement.dataset["theme"] = "light";
    render(<OwnershipHarness />);

    const rootBoundary = screen.getByTestId("root-action").closest<HTMLElement>("[data-theme]");
    expect(rootBoundary).toBe(document.documentElement);
    expect(rootBoundary?.dataset["brand"]).toBe("meowl");
    expect(rootBoundary?.dataset["theme"]).toBe("light");

    const localBoundary = screen
      .getByTestId("local-sheet-body")
      .closest<HTMLElement>("[data-theme]");
    expect(localBoundary).not.toBe(document.documentElement);
    expect(localBoundary?.dataset["brand"]).toBe("qntx");
    expect(localBoundary?.dataset["theme"]).toBe("dark");
  });
});
