import type { MouseEvent, ReactElement, RefCallback } from "react";
import type { ViewInstance } from "react-native";

import { useCn } from "../provider/ui-hooks";
import { owns } from "./interactive";
import type { PressableProps, PressableRole } from "./pressable.types";

const SELECTABLE_ROLES: ReadonlySet<PressableRole> = new Set(["tab", "menuitem"]);
const CHECKABLE_ROLES: ReadonlySet<PressableRole> = new Set([
  "checkbox",
  "switch",
  "radio",
  "menuitemradio",
]);

export function Pressable({
  children,
  className,
  ref,
  onPress,
  onLongPress,
  disabled,
  feedback,
  role = "button",
  selected,
  checked,
  expanded,
  accessibilityLabel,
  accessibilityHint,
  accessibilityDisabled,
  testID,
}: PressableProps): ReactElement {
  const cn = useCn();
  // A click that starts in a nested control belongs to it — the inner responder wins, matching
  // native Pressables (an inline row action must not also open the row).
  const onClick = (event: MouseEvent<HTMLButtonElement>): void => {
    if (!owns(event)) {
      return;
    }
    onPress?.();
  };

  const onContextMenu = (event: MouseEvent<HTMLButtonElement>): void => {
    if (onLongPress !== undefined) {
      event.preventDefault();
      const rect = event.currentTarget.getBoundingClientRect();
      onLongPress({ x: event.clientX, y: event.clientY, bounds: rect });
    }
  };

  // The host node IS a DOM element here — the shared ref contract names it ViewInstance for the
  // native side; callers only rely on the DOM-compatible surface (focus/blur/measure).
  const setHost: RefCallback<HTMLElement> = (node) => {
    if (node === null) {
      if (typeof ref === "function") {
        ref(null);
      } else if (ref !== undefined && ref !== null) {
        ref.current = null;
      }
      return;
    }
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a web host element is the shared ref contract's ViewInstance
    const host: ViewInstance = node as unknown as ViewInstance;
    if (typeof ref === "function") {
      ref(host);
    } else if (ref !== undefined && ref !== null) {
      ref.current = host;
    }
  };

  return (
    <button
      type="button"
      ref={ref === undefined ? undefined : setHost}
      className={cn(
        "mv",
        "focus-visible:ring-focus focus-visible:ring-offset-card cursor-pointer focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-default",
        className,
      )}
      role={role === "button" ? undefined : role}
      onClick={onClick}
      onContextMenu={onContextMenu}
      disabled={disabled}
      aria-label={accessibilityLabel}
      aria-description={accessibilityHint}
      aria-disabled={accessibilityDisabled === true ? true : undefined}
      aria-selected={SELECTABLE_ROLES.has(role) ? selected : undefined}
      aria-checked={CHECKABLE_ROLES.has(role) ? checked : undefined}
      aria-pressed={role === "button" && checked !== undefined ? checked : undefined}
      aria-expanded={expanded}
      data-presses-surface={feedback === "surface" ? "" : undefined}
      data-testid={testID}
    >
      {children}
    </button>
  );
}
