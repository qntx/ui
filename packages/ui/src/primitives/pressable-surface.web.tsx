import { useEffect, useEffectEvent, useRef } from "react";
import type { KeyboardEvent, MouseEvent, PointerEvent, ReactElement } from "react";

import { useNavigation } from "../platform/navigation";
import { useCn } from "../provider/ui-hooks";
import { insideSecondaryAction, INTERACTIVE, owns } from "./interactive";
import type { PressableSurfaceProps } from "./pressable-surface.types";

/**
 * Every mounted surface's scroll release. A scroll anywhere — the window or a scrollable ancestor
 * between it and the card — turns the pending hold into a scroll. One capture-phase window listener
 * serves all surfaces: it is installed when the first surface mounts and kept for the page
 * lifetime, so mounting and unmounting cards never touches the window's listeners.
 */
const scrollReleases = new Set<() => void>();

const releaseAllOnScroll = (): void => {
  for (const release of scrollReleases) {
    release();
  }
};

let scrollListening = false;

function listenForScroll(release: () => void): () => void {
  if (!scrollListening) {
    scrollListening = true;
    globalThis.addEventListener("scroll", releaseAllOnScroll, { capture: true });
  }
  scrollReleases.add(release);
  return () => {
    scrollReleases.delete(release);
  };
}

/**
 * A press the surface shows its scale for: one it owns outright, or one whose nearest interactive
 * ancestor is a `data-presses-surface` media target belonging to this surface — the marker check
 * re-scopes to the innermost surface, so a nested card's media never presses the outer card.
 */
const ownsPress = (event: PointerEvent<HTMLDivElement>): boolean => {
  const { target } = event;
  if (!(target instanceof Element)) {
    return false;
  }
  if (owns(event)) {
    return true;
  }
  const interactive = target.closest(INTERACTIVE);
  return (
    interactive instanceof HTMLElement &&
    interactive.dataset["pressesSurface"] !== undefined &&
    interactive.closest("[data-pressable-surface]") === event.currentTarget
  );
};

/** The card menu's hold duration (spec 长按菜单: 350ms) — the same as the native delayLongPress. */
const MENU_LONG_PRESS_MS = 350;
/** Finger drift past the tap slop is a scroll or a swipe, not a hold. */
const HOLD_SLOP_PX = 10;

/**
 * A whole-card press target that routes to `href`. Plain left clicks push the route; meta/ctrl/
 * shift clicks and middle clicks open it in a new tab. Not focusable — keyboard and screen-reader
 * users reach the destination through the real link the card renders inside its header.
 *
 * `onLongPress` is the card's context menu: right-click (`contextmenu`) opens it at the pointer,
 * and Shift+F10 or the ContextMenu key opens it from wherever a descendant has keyboard focus. A
 * surface without `href` (the detail's focus card) stays inert on click but carries the same menu.
 */
export function PressableSurface({
  href,
  onLongPress,
  className,
  testID,
  children,
}: PressableSurfaceProps): ReactElement {
  const cn = useCn();
  const navigation = useNavigation();
  // The touch hold: iOS Safari never fires contextmenu, so touch devices get the card menu from a
  // hold timer of their own; Chrome's release contextmenu then only suppresses the browser menu.
  const hold = useRef<{ x: number; y: number; timer: ReturnType<typeof setTimeout> } | undefined>(
    undefined,
  );
  // Whether the surface's last owned pointerdown was a touch — the contextmenu that follows a
  // held touch must not open the menu a second time.
  const downWasTouch = useRef(false);
  // A hold that already opened the menu swallows the release click, so it never navigates.
  const swallowClick = useRef(false);
  const surfaceRef = useRef<HTMLDivElement>(null);
  // The touch/pen down that set `data-pressed` — its start point feeds the release slop.
  const pressed = useRef<{ x: number; y: number } | undefined>(undefined);

  const clearPressed = (): void => {
    pressed.current = undefined;
    const surface = surfaceRef.current;
    if (surface !== null) {
      delete surface.dataset["pressed"];
    }
  };

  const cancelHold = (): void => {
    if (hold.current !== undefined) {
      clearTimeout(hold.current.timer);
      hold.current = undefined;
    }
  };
  const releasePress = (): void => {
    cancelHold();
    clearPressed();
  };
  const releaseOnScroll = useEffectEvent(() => {
    releasePress();
  });

  useEffect(() => {
    const unlisten = listenForScroll(releaseOnScroll);
    return () => {
      unlisten();
      releaseOnScroll();
    };
  }, []);

  const openInNewTab = (): void => {
    if (href !== undefined) {
      globalThis.open(href, "_blank", "noopener,noreferrer");
    }
  };

  const onClick = (event: MouseEvent<HTMLDivElement>): void => {
    if (swallowClick.current) {
      swallowClick.current = false;
      event.preventDefault();
      return;
    }
    if (!owns(event) || href === undefined) {
      return;
    }
    if ((globalThis.getSelection()?.toString() ?? "") !== "") {
      return;
    }
    if (event.metaKey || event.ctrlKey || event.shiftKey) {
      event.preventDefault();
      openInNewTab();
      return;
    }
    if (event.button !== 0) {
      return;
    }
    navigation.push(href);
  };

  const onAuxClick = (event: MouseEvent<HTMLDivElement>): void => {
    if (event.button !== 1 || !owns(event)) {
      return;
    }
    event.preventDefault();
    openInNewTab();
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>): void => {
    const ownsSurface = owns(event);
    const secondaryChild = ownsSurface && insideSecondaryAction(event);
    if (ownsSurface) {
      downWasTouch.current = !secondaryChild && event.pointerType === "touch";
    }
    swallowClick.current = false;
    cancelHold();
    // The touch/pen press feedback: the surface scales through its `data-pressed` attribute —
    // mouse pointers never set it, so desktop hover styling is untouched.
    if (ownsPress(event) && href !== undefined && event.pointerType !== "mouse") {
      pressed.current = { x: event.clientX, y: event.clientY };
      event.currentTarget.dataset["pressed"] = "";
    } else {
      clearPressed();
    }
    if (
      event.pointerType !== "touch" ||
      onLongPress === undefined ||
      !ownsSurface ||
      secondaryChild
    ) {
      return;
    }
    const { clientX: x, clientY: y, currentTarget } = event;
    hold.current = {
      x,
      y,
      timer: setTimeout(() => {
        hold.current = undefined;
        swallowClick.current = true;
        clearPressed();
        const rect = currentTarget.getBoundingClientRect();
        const layout = { width: currentTarget.offsetWidth, height: currentTarget.offsetHeight };
        onLongPress({
          x,
          y,
          bounds:
            layout.width === 0
              ? { x: rect.x, y: rect.y, width: rect.width, height: rect.height }
              : {
                  x: rect.x + rect.width / 2 - layout.width / 2,
                  y: rect.y + rect.height / 2 - layout.height / 2,
                  width: layout.width,
                  height: layout.height,
                },
        });
      }, MENU_LONG_PRESS_MS),
    };
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    const pending = hold.current;
    if (pending !== undefined) {
      const dx = event.clientX - pending.x;
      const dy = event.clientY - pending.y;
      if (dx * dx + dy * dy > HOLD_SLOP_PX * HOLD_SLOP_PX) {
        cancelHold();
      }
    }
    const start = pressed.current;
    if (start !== undefined) {
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (dx * dx + dy * dy > HOLD_SLOP_PX * HOLD_SLOP_PX) {
        clearPressed();
      }
    }
  };

  const onContextMenu = (event: MouseEvent<HTMLDivElement>): void => {
    if (onLongPress === undefined || !owns(event)) {
      return;
    }
    // The hold already opened the menu — Android Chrome still fires contextmenu on release;
    // suppress the browser's menu without re-opening.
    if (downWasTouch.current) {
      event.preventDefault();
      return;
    }
    // Right-click over a text selection belongs to the browser menu (Copy…), not the card menu.
    if ((globalThis.getSelection()?.toString() ?? "") !== "") {
      return;
    }
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    onLongPress({
      x: event.clientX,
      y: event.clientY,
      bounds: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
    });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (onLongPress === undefined || event.defaultPrevented) {
      return;
    }
    // The keyboard menu keys — Shift+F10 on every layout, the ContextMenu key on some — open the
    // same menu anchored to the card, matching the platform context-menu shortcut.
    if (!((event.key === "F10" && event.shiftKey) || event.key === "ContextMenu")) {
      return;
    }
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    onLongPress({
      x: rect.x + rect.width / 2,
      y: rect.y + rect.height / 2,
      bounds: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
      keyboard: true,
    });
  };

  return (
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- deliberately not focusable: the header's time link carries the keyboard path
    <div
      ref={surfaceRef}
      className={cn("mv", href !== undefined && "web:cursor-pointer", className)}
      data-pressable-surface=""
      data-testid={testID}
      onClick={onClick}
      onAuxClick={onAuxClick}
      onContextMenu={onContextMenu}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={releasePress}
      onPointerCancel={releasePress}
    >
      {children}
    </div>
  );
}
