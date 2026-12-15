import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vite-plus/test";

import { NavigationContext } from "../platform/navigation";
import type { Navigation } from "../platform/navigation";
import { Sheet } from "./sheet";

function makeNavigation(): Navigation & { pushOverlay: ReturnType<typeof vi.fn> } {
  const pushOverlay = vi.fn((_onBack: () => void) => () => undefined);
  return {
    push: vi.fn(),
    replace: vi.fn(),
    setSearch: vi.fn(),
    back: vi.fn(),
    canGoBack: vi.fn(() => true),
    preload: vi.fn(),
    home: vi.fn(),
    pushOverlay,
  };
}

function Harness({
  titleHidden = false,
  dismissible = true,
  dimmed = true,
  snapPoints,
  footer,
  children = <button type="button">item</button>,
}: {
  titleHidden?: boolean;
  dismissible?: boolean;
  dimmed?: boolean;
  snapPoints?: ReadonlyArray<"auto" | number>;
  footer?: ReactElement;
  children?: ReactElement;
}): ReactElement {
  const navigation = makeNavigation();
  const [open, setOpen] = useState(false);
  return (
    <NavigationContext value={navigation}>
      <button
        type="button"
        data-testid="trigger"
        onClick={() => {
          setOpen(true);
        }}
      >
        Open
      </button>
      <Sheet
        open={open}
        onOpenChange={setOpen}
        title="Actions"
        titleHidden={titleHidden}
        dismissible={dismissible}
        dimmed={dimmed}
        snapPoints={snapPoints}
        footer={footer}
      >
        {children}
      </Sheet>
    </NavigationContext>
  );
}

describe("Sheet (web)", () => {
  it("keeps one overlay entry when the parent re-renders with a new onOpenChange", async () => {
    const release = vi.fn();
    const navigation = makeNavigation();
    navigation.pushOverlay.mockReturnValue(release);
    function ChurnHarness(): ReactElement {
      const [open, setOpen] = useState(false);
      const [tick, setTick] = useState(0);
      return (
        <NavigationContext value={navigation}>
          <button
            type="button"
            data-testid="trigger"
            onClick={() => {
              setOpen(true);
            }}
          >
            Open
          </button>
          <button
            type="button"
            data-testid="tick"
            onClick={() => {
              setTick(tick + 1);
            }}
          >
            {tick}
          </button>
          {/* A fresh inline callback every render — the common parent case. */}
          <Sheet
            open={open}
            onOpenChange={() => {
              setOpen(false);
            }}
            title="Actions"
          >
            <span>body</span>
          </Sheet>
        </NavigationContext>
      );
    }
    render(<ChurnHarness />);
    fireEvent.click(screen.getByTestId("trigger"));
    await screen.findByRole("dialog");
    fireEvent.click(screen.getByTestId("tick"));
    fireEvent.click(screen.getByTestId("tick"));
    expect(screen.getByRole("dialog")).not.toBeNull();
    expect(navigation.pushOverlay).toHaveBeenCalledTimes(1);
    expect(release).not.toHaveBeenCalled();
  });

  it("renders a labelled dialog docked for sheets", async () => {
    render(<Harness />);
    fireEvent.click(screen.getByTestId("trigger"));
    const dialog = await screen.findByRole("dialog");
    const id = dialog.getAttribute("aria-labelledby");
    expect(document.querySelector(`[id="${id}"]`)?.textContent).toBe("Actions");
  });

  it("keeps a hidden title labelling the sheet", async () => {
    render(<Harness titleHidden />);
    fireEvent.click(screen.getByTestId("trigger"));
    const dialog = await screen.findByRole("dialog");
    const id = dialog.getAttribute("aria-labelledby");
    expect(document.querySelector(`[id="${id}"]`)?.textContent).toBe("Actions");
    expect(screen.getByText("Actions").classList.contains("sr-only")).toBe(true);
  });

  it("closes on Escape and calls onOpenChange", async () => {
    render(<Harness />);
    fireEvent.click(screen.getByTestId("trigger"));
    await screen.findByRole("dialog");
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });

  it("stays open on Escape and outside press when not dismissible", async () => {
    render(<Harness dismissible={false} />);
    fireEvent.click(screen.getByTestId("trigger"));
    await screen.findByRole("dialog");
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(screen.getByRole("dialog")).not.toBeNull();
    fireEvent.pointerDown(document.body);
    fireEvent.click(document.body);
    expect(screen.getByRole("dialog")).not.toBeNull();
  });

  it("renders no backdrop when undimmed", async () => {
    render(<Harness dimmed={false} />);
    fireEvent.click(screen.getByTestId("trigger"));
    const dialog = await screen.findByRole("dialog");
    expect(dialog).not.toBeNull();
    // An undimmed sheet renders no backdrop at all.
    expect(document.querySelector(".bg-overlay")).toBeNull();
  });

  it("pins the popup height to a numeric snap point", async () => {
    render(<Harness snapPoints={[0.6]} />);
    fireEvent.click(screen.getByTestId("trigger"));
    const dialog = await screen.findByRole("dialog");
    // happy-dom drops the unknown `dvh` unit, so the inline height is unobservable here — the
    // detent's footprint is the dropped content-sizing class.
    expect(dialog.className).not.toContain("max-h-[85vh]");
  });

  it("renders the footer pinned below the body", async () => {
    render(<Harness snapPoints={[0.6]} footer={<button type="button">composer</button>} />);
    fireEvent.click(screen.getByTestId("trigger"));
    await screen.findByRole("dialog");
    expect(screen.getByRole("button", { name: "composer" })).not.toBeNull();
  });

  it("opens without focusing the first field", async () => {
    render(
      <Harness>
        <input type="text" aria-label="search" />
      </Harness>,
    );
    fireEvent.click(screen.getByTestId("trigger"));
    const dialog = await screen.findByRole("dialog");
    const input = screen.getByRole("textbox", { name: "search" });
    // Focus lands on the popup itself, never inside its first field.
    expect(document.activeElement).not.toBe(input);
    expect(dialog.contains(document.activeElement)).toBe(true);
  });

  it("scrolls the body inside the dialog so the footer never covers content", async () => {
    render(<Harness footer={<button type="button">done</button>} />);
    fireEvent.click(screen.getByTestId("trigger"));
    await screen.findByRole("dialog");
    expect(screen.getByText("item").parentElement?.className).toContain("overflow-y-auto");
  });

  it("pads the content top only when the title is hidden", async () => {
    const { unmount } = render(<Harness titleHidden />);
    fireEvent.click(screen.getByTestId("trigger"));
    await screen.findByRole("dialog");
    expect(screen.getByText("item").parentElement?.className).toContain("pt-4");
    unmount();

    render(<Harness />);
    fireEvent.click(screen.getByTestId("trigger"));
    await screen.findByRole("dialog");
    expect(screen.getByText("item").parentElement?.className).not.toContain("pt-4");
  });
});
