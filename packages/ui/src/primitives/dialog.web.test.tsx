import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vite-plus/test";

import { NavigationContext } from "../platform/navigation";
import type { Navigation } from "../platform/navigation";
import { Dialog } from "./dialog";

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
  dismissible = true,
  titleHidden = false,
  historyEntry,
  navigation = makeNavigation(),
}: {
  dismissible?: boolean;
  titleHidden?: boolean;
  historyEntry?: boolean;
  navigation?: Navigation & { pushOverlay: ReturnType<typeof vi.fn> };
}): ReactElement {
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
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Confirm"
        titleHidden={titleHidden}
        description="Are you sure?"
        dismissible={dismissible}
        historyEntry={historyEntry}
      >
        <button type="button">inside</button>
      </Dialog>
    </NavigationContext>
  );
}

function openDialog(): void {
  fireEvent.click(screen.getByTestId("trigger"));
}

function labelledBy(el: Element): string | null | undefined {
  const id = el.getAttribute("aria-labelledby");
  expect(id).not.toBeNull();
  return document.querySelector(`[id="${id}"]`)?.textContent;
}

describe("Dialog (web)", () => {
  it("renders a labelled dialog and pushes an overlay entry", async () => {
    const navigation = makeNavigation();
    render(<Harness navigation={navigation} />);
    openDialog();

    const dialog = await screen.findByRole("dialog");
    expect(labelledBy(dialog)).toBe("Confirm");
    const describedBy = dialog.getAttribute("aria-describedby");
    expect(describedBy).not.toBeNull();
    expect(document.querySelector(`[id="${describedBy}"]`)?.textContent).toBe("Are you sure?");
    expect(navigation.pushOverlay).toHaveBeenCalledTimes(1);
  });

  it("keeps a visually hidden title labelling the dialog", async () => {
    render(<Harness titleHidden />);
    openDialog();
    const dialog = await screen.findByRole("dialog");
    expect(labelledBy(dialog)).toBe("Confirm");
    const heading = screen.getByText("Confirm");
    expect(heading.classList.contains("sr-only")).toBe(true);
  });

  it("moves focus into the dialog on open and back to the trigger on close", async () => {
    render(<Harness />);
    const trigger = screen.getByTestId("trigger");
    // fireEvent.click does not move focus like a real pointer press does.
    trigger.focus();
    openDialog();
    const dialog = await screen.findByRole("dialog");
    await waitFor(() => {
      expect(dialog.contains(document.activeElement)).toBe(true);
    });
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(document.activeElement).toBe(trigger);
    });
  });

  it("takes no overlay entry with historyEntry=false", async () => {
    const navigation = makeNavigation();
    render(<Harness navigation={navigation} historyEntry={false} />);
    openDialog();
    await screen.findByRole("dialog");
    expect(navigation.pushOverlay).not.toHaveBeenCalled();
  });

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
          <Dialog
            open={open}
            onOpenChange={() => {
              setOpen(false);
            }}
            title="Confirm"
          >
            <span>body</span>
          </Dialog>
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

  it("releases the overlay entry when it closes", async () => {
    const release = vi.fn();
    const navigation = makeNavigation();
    navigation.pushOverlay.mockReturnValue(release);
    render(<Harness navigation={navigation} />);
    openDialog();
    await screen.findByRole("dialog");
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => {
      expect(release).toHaveBeenCalledTimes(1);
    });
  });

  it("closes on backdrop press when dismissible", async () => {
    render(<Harness />);
    openDialog();
    await screen.findByRole("dialog");
    const backdrop = document.querySelector(".bg-overlay");
    expect(backdrop).not.toBeNull();
    fireEvent.pointerDown(backdrop!);
    fireEvent.pointerUp(backdrop!);
    fireEvent.click(backdrop!);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });

  it("ignores Escape and backdrop when not dismissible", async () => {
    render(<Harness dismissible={false} />);
    openDialog();
    await screen.findByRole("dialog");
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeNull();
    const backdrop = document.querySelector(".bg-overlay");
    fireEvent.pointerDown(backdrop!);
    expect(screen.queryByRole("dialog")).not.toBeNull();
  });
});
