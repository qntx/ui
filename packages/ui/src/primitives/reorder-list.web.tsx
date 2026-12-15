import { useEffect, useId, useRef, useState } from "react";
import type { ReactElement } from "react";

import { useUiStrings } from "../provider/ui-hooks";
import { Icon } from "./icon";
import type { ReorderListProps } from "./reorder-list.types";

/**
 * The keyboard-driven reorder list: every row leads with a focusable handle button whose ArrowUp /
 * ArrowDown keys call `onMove` — focus follows the moved row's handle, and a polite live region
 * announces the new position. No pointer drag: the handle is keyboard only by design.
 */
export function ReorderList<T>({
  items,
  keyOf,
  rowHeight,
  renderItem,
  handleLabel,
  onMove,
  testID,
}: ReorderListProps<T>): ReactElement {
  const strings = useUiStrings();
  const descriptionId = useId();
  const [announcement, setAnnouncement] = useState("");
  const handlesRef = useRef(new Map<string, HTMLButtonElement>());
  const movedKeyRef = useRef<string | undefined>(undefined);

  // After `onMove` reorders the rows, put focus back on the moved row's handle.
  useEffect(() => {
    const key = movedKeyRef.current;
    if (key === undefined || items.length === 0) {
      return;
    }
    movedKeyRef.current = undefined;
    handlesRef.current.get(key)?.focus();
  }, [items]);

  const move = (from: number, to: number): void => {
    if (to < 0 || to >= items.length || from === to) {
      return;
    }
    const item = items[from];
    if (item === undefined) {
      return;
    }
    movedKeyRef.current = keyOf(item);
    onMove(from, to);
    setAnnouncement(strings.movedTo(to + 1, items.length));
  };

  return (
    <div data-testid={testID}>
      <ul className="list-none">
        {items.map((item, index) => {
          const key = keyOf(item);
          return (
            <li key={key} className="flex flex-row items-stretch" style={{ height: rowHeight }}>
              <button
                type="button"
                ref={(node) => {
                  if (node === null) {
                    handlesRef.current.delete(key);
                  } else {
                    handlesRef.current.set(key, node);
                  }
                }}
                className="text-muted focus-visible:ring-focus flex w-11 shrink-0 items-center justify-center outline-none focus-visible:ring-2"
                aria-keyshortcuts="ArrowUp ArrowDown"
                aria-describedby={descriptionId}
                data-testid={testID === undefined ? undefined : `${testID}-handle-${key}`}
                onKeyDown={(event) => {
                  if (event.key === "ArrowUp") {
                    event.preventDefault();
                    move(index, index - 1);
                  } else if (event.key === "ArrowDown") {
                    event.preventDefault();
                    move(index, index + 1);
                  }
                }}
              >
                <Icon name="grip" size="row" className="text-muted" />
                <span className="sr-only">{handleLabel(item)}</span>
              </button>
              <div className="min-w-0 flex-1">{renderItem(item, index)}</div>
            </li>
          );
        })}
      </ul>
      <span id={descriptionId} className="sr-only">
        {strings.reorderHint}
      </span>
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>
    </div>
  );
}
