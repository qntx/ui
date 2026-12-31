import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vite-plus/test";

import { testStrings } from "../../test-support/strings";
import { UiProvider } from "../provider/ui-provider";
import { ReorderList } from "./reorder-list";
import { Text } from "./text";

const ITEMS = [
  { key: "a", label: "Alpha" },
  { key: "b", label: "Beta" },
  { key: "c", label: "Gamma" },
];

function Harness({ onMove }: { onMove: (from: number, to: number) => void }): ReactElement {
  const [items, setItems] = useState(ITEMS);
  return (
    <UiProvider strings={testStrings}>
      <ReorderList
        items={items}
        keyOf={(item) => item.key}
        rowHeight={44}
        renderItem={(item) => <Text>{item.label}</Text>}
        handleLabel={(item) => `Reorder ${item.label}`}
        testID="list"
        onMove={(from, to) => {
          onMove(from, to);
          setItems((current) => {
            const next = [...current];
            const [item] = next.splice(from, 1);
            if (item === undefined) {
              return current;
            }
            next.splice(to, 0, item);
            return next;
          });
        }}
      />
    </UiProvider>
  );
}

describe("ReorderList (web)", () => {
  it("moves a row down with ArrowDown and keeps focus on its handle", () => {
    const onMove = vi.fn();
    render(<Harness onMove={onMove} />);
    const handle = screen.getByTestId("list-handle-a");
    handle.focus();
    fireEvent.keyDown(handle, { key: "ArrowDown" });
    expect(onMove).toHaveBeenCalledWith(0, 1);
    // Alpha is now at index 1; its handle keeps focus.
    expect(document.activeElement).toBe(screen.getByTestId("list-handle-a"));
  });

  it("announces the new position politely", () => {
    render(<Harness onMove={vi.fn()} />);
    fireEvent.keyDown(screen.getByTestId("list-handle-b"), { key: "ArrowDown" });
    expect(document.querySelector("[aria-live='polite']")?.textContent).toBe(
      "Moved to position 3 of 3",
    );
  });

  it("clamps moves at the list ends", () => {
    const onMove = vi.fn();
    render(<Harness onMove={onMove} />);
    fireEvent.keyDown(screen.getByTestId("list-handle-a"), { key: "ArrowUp" });
    fireEvent.keyDown(screen.getByTestId("list-handle-c"), { key: "ArrowDown" });
    expect(onMove).not.toHaveBeenCalled();
  });

  it("labels handles and exposes the keyboard shortcut", () => {
    render(<Harness onMove={vi.fn()} />);
    const handle = screen.getByTestId("list-handle-b");
    // The handle names itself from hidden content (the icon-button guard rejects icon-only
    // pressables) — the hidden label, not an aria-label attribute, is the contract.
    expect(handle.querySelector(".sr-only")?.textContent).toBe("Reorder Beta");
    expect(handle.getAttribute("aria-keyshortcuts")).toBe("ArrowUp ArrowDown");
  });

  it("keeps the list markup to real rows and the live region outside it", () => {
    render(<Harness onMove={vi.fn()} />);
    const list = screen.getByRole("list");
    expect(list.children).toHaveLength(ITEMS.length);
    for (const child of list.children) {
      expect(child.tagName).toBe("LI");
    }
    expect(document.querySelector("[aria-live='polite']")).not.toBeNull();
  });
});
