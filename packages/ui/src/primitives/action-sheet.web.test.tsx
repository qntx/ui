import { render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { useState } from "react";
import { describe, expect, it, vi } from "vite-plus/test";

import { NavigationContext } from "../platform/navigation";
import type { Navigation } from "../platform/navigation";
import { UiProvider } from "../provider/ui-provider";
import { ActionSheet } from "./action-sheet";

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

describe("ActionSheet (web)", () => {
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
});
