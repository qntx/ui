import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { NavigationContext } from "../platform/navigation";
import type { Navigation } from "../platform/navigation";
import { Pressable } from "./pressable";
import { PressableSurface } from "./pressable-surface";

function makeNavigation(): Navigation {
  return {
    push: vi.fn((_href: string): void => undefined),
    replace: vi.fn((_href: string): void => undefined),
    setSearch: vi.fn(),
    back: vi.fn((): void => undefined),
    canGoBack: () => false,
    preload: vi.fn((_href: string): void => undefined),
    home: () => undefined,
    pushOverlay: () => () => undefined,
  };
}

function Providers({ navigation, children }: { navigation: Navigation; children: ReactNode }) {
  return <NavigationContext value={navigation}>{children}</NavigationContext>;
}

function Surface({ navigation }: { navigation: Navigation }): ReactElement {
  return (
    <Providers navigation={navigation}>
      <PressableSurface href="/notes/outer" testID="surface">
        <span>card body</span>
        <a href="/other">inner link</a>
        <button type="button">inner button</button>
        <PressableSurface href="/notes/inner" testID="surface-inner">
          <span>nested</span>
        </PressableSurface>
      </PressableSurface>
    </Providers>
  );
}

describe("PressableSurface (web)", () => {
  afterEach(() => {
    globalThis.getSelection()?.removeAllRanges();
    vi.restoreAllMocks();
  });

  it("renders a non-focusable div carrying the surface marker", () => {
    const navigation = makeNavigation();
    render(<Surface navigation={navigation} />);
    const el = screen.getByTestId("surface");
    expect(el.tagName).toBe("DIV");
    expect(el.dataset["pressableSurface"]).not.toBeNull();
    expect(el.getAttribute("tabindex")).toBeNull();
  });

  it("pushes the href on a plain left click", () => {
    const navigation = makeNavigation();
    render(<Surface navigation={navigation} />);
    fireEvent.click(screen.getByText("card body"));
    expect(navigation.push).toHaveBeenCalledWith("/notes/outer");
  });

  it("ignores clicks from an inner button", () => {
    const navigation = makeNavigation();
    render(<Surface navigation={navigation} />);
    fireEvent.click(screen.getByRole("button"));
    expect(navigation.push).not.toHaveBeenCalled();
  });

  it("ignores clicks from an inner link", () => {
    const navigation = makeNavigation();
    render(<Surface navigation={navigation} />);
    fireEvent.click(screen.getByRole("link"));
    expect(navigation.push).not.toHaveBeenCalled();
  });

  it("a nested surface navigates alone", () => {
    const navigation = makeNavigation();
    render(<Surface navigation={navigation} />);
    fireEvent.click(screen.getByText("nested"));
    expect(navigation.push).toHaveBeenCalledTimes(1);
    expect(navigation.push).toHaveBeenCalledWith("/notes/inner");
  });

  it("suppresses navigation while text is selected", () => {
    const navigation = makeNavigation();
    render(<Surface navigation={navigation} />);
    globalThis.getSelection()?.selectAllChildren(screen.getByText("card body"));
    fireEvent.click(screen.getByText("card body"));
    expect(navigation.push).not.toHaveBeenCalled();
  });

  it.each(["metaKey", "ctrlKey", "shiftKey"])("opens a new tab on %s click", (modifier) => {
    const navigation = makeNavigation();
    const open = vi.spyOn(globalThis, "open").mockReturnValue(null);
    render(<Surface navigation={navigation} />);
    fireEvent.click(screen.getByText("card body"), { [modifier]: true });
    expect(open).toHaveBeenCalledWith("/notes/outer", "_blank", "noopener,noreferrer");
    expect(navigation.push).not.toHaveBeenCalled();
  });

  it("opens the menu after a 350ms touch hold", () => {
    vi.useFakeTimers();
    const onLongPress = vi.fn();
    const navigation = makeNavigation();
    render(
      <Providers navigation={navigation}>
        <PressableSurface href="/notes/x" onLongPress={onLongPress} testID="surface">
          <span>card body</span>
        </PressableSurface>
      </Providers>,
    );
    const el = screen.getByTestId("surface");
    fireEvent.pointerDown(el, { pointerType: "touch", clientX: 20, clientY: 30 });
    fireEvent.contextMenu(el, { clientX: 20, clientY: 30 });
    expect(onLongPress).not.toHaveBeenCalled();
    vi.advanceTimersByTime(350);
    expect(onLongPress).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it("cancels the touch hold when the finger moves", () => {
    vi.useFakeTimers();
    const onLongPress = vi.fn();
    render(
      <Providers navigation={makeNavigation()}>
        <PressableSurface onLongPress={onLongPress} testID="surface">
          <span>card body</span>
        </PressableSurface>
      </Providers>,
    );
    const el = screen.getByTestId("surface");
    fireEvent.pointerDown(el, { pointerType: "touch", clientX: 20, clientY: 30 });
    fireEvent.pointerMove(el, { pointerType: "touch", clientX: 45, clientY: 30 });
    vi.advanceTimersByTime(500);
    expect(onLongPress).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it("cancels the touch hold on scroll", () => {
    vi.useFakeTimers();
    const onLongPress = vi.fn();
    render(
      <Providers navigation={makeNavigation()}>
        <PressableSurface onLongPress={onLongPress} testID="surface">
          <span>card body</span>
        </PressableSurface>
      </Providers>,
    );
    const el = screen.getByTestId("surface");
    fireEvent.pointerDown(el, { pointerType: "touch", clientX: 20, clientY: 30 });
    fireEvent.scroll(document);
    vi.advanceTimersByTime(500);
    expect(onLongPress).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it("swallows the click that ends a hold and does not open twice on the release contextmenu", () => {
    vi.useFakeTimers();
    const onLongPress = vi.fn();
    const navigation = makeNavigation();
    render(
      <Providers navigation={navigation}>
        <PressableSurface href="/notes/x" onLongPress={onLongPress} testID="surface">
          <span>card body</span>
        </PressableSurface>
      </Providers>,
    );
    const el = screen.getByTestId("surface");
    fireEvent.pointerDown(el, { pointerType: "touch", clientX: 20, clientY: 30 });
    vi.advanceTimersByTime(350);
    fireEvent.pointerUp(el, { pointerType: "touch", clientX: 20, clientY: 30 });
    fireEvent.click(el, { clientX: 20, clientY: 30 });
    expect(navigation.push).not.toHaveBeenCalled();
    // Android Chrome still fires contextmenu after the held touch releases.
    fireEvent.contextMenu(el, { clientX: 20, clientY: 30 });
    expect(onLongPress).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it("lets right-click through to the browser over a text selection", () => {
    const onLongPress = vi.fn();
    render(
      <Providers navigation={makeNavigation()}>
        <PressableSurface onLongPress={onLongPress} testID="surface">
          <span>card body</span>
        </PressableSurface>
      </Providers>,
    );
    globalThis.getSelection()?.selectAllChildren(screen.getByText("card body"));
    fireEvent.contextMenu(screen.getByTestId("surface"), { clientX: 20, clientY: 30 });
    expect(onLongPress).not.toHaveBeenCalled();
  });

  it("opens only the inner surface's menu on Shift+F10 inside a nested surface", () => {
    const outer = vi.fn();
    const inner = vi.fn();
    render(
      <Providers navigation={makeNavigation()}>
        <PressableSurface onLongPress={outer} testID="outer">
          <PressableSurface onLongPress={inner} testID="inner">
            <button type="button">inner button</button>
          </PressableSurface>
        </PressableSurface>
      </Providers>,
    );
    fireEvent.keyDown(screen.getByRole("button"), { key: "F10", shiftKey: true });
    expect(inner).toHaveBeenCalledTimes(1);
    expect(outer).not.toHaveBeenCalled();
  });

  it("sets data-pressed on a touch pointerdown and clears it on pointerup", () => {
    const navigation = makeNavigation();
    render(<Surface navigation={navigation} />);
    const el = screen.getByTestId("surface");
    fireEvent.pointerDown(el, { pointerType: "touch", clientX: 20, clientY: 30 });
    expect(el.dataset["pressed"]).toBe("");
    fireEvent.pointerUp(el, { pointerType: "touch" });
    expect(el.dataset["pressed"]).toBeUndefined();
  });

  it("clears data-pressed on pointercancel, scroll and a move past the slop", () => {
    const navigation = makeNavigation();
    render(<Surface navigation={navigation} />);
    const el = screen.getByTestId("surface");

    fireEvent.pointerDown(el, { pointerType: "touch", clientX: 20, clientY: 30 });
    fireEvent.pointerCancel(el, { pointerType: "touch" });
    expect(el.dataset["pressed"]).toBeUndefined();

    fireEvent.pointerDown(el, { pointerType: "touch", clientX: 20, clientY: 30 });
    fireEvent.scroll(document);
    expect(el.dataset["pressed"]).toBeUndefined();

    fireEvent.pointerDown(el, { pointerType: "touch", clientX: 20, clientY: 30 });
    fireEvent.pointerMove(el, { pointerType: "touch", clientX: 45, clientY: 30 });
    expect(el.dataset["pressed"]).toBeUndefined();
  });

  it("clears data-pressed when the hold opens the menu", () => {
    vi.useFakeTimers();
    const onLongPress = vi.fn();
    const navigation = makeNavigation();
    render(
      <Providers navigation={navigation}>
        <PressableSurface href="/notes/x" onLongPress={onLongPress} testID="surface">
          <span>card body</span>
        </PressableSurface>
      </Providers>,
    );
    const el = screen.getByTestId("surface");
    fireEvent.pointerDown(el, { pointerType: "touch", clientX: 20, clientY: 30 });
    expect(el.dataset["pressed"]).toBe("");
    vi.advanceTimersByTime(350);
    expect(onLongPress).toHaveBeenCalledTimes(1);
    expect(el.dataset["pressed"]).toBeUndefined();
    vi.useRealTimers();
  });

  it("never sets data-pressed for a mouse pointer", () => {
    const navigation = makeNavigation();
    render(<Surface navigation={navigation} />);
    const el = screen.getByTestId("surface");
    fireEvent.pointerDown(el, { pointerType: "mouse", clientX: 20, clientY: 30 });
    expect(el.dataset["pressed"]).toBeUndefined();
  });

  it("never sets data-pressed without an href", () => {
    render(
      <Providers navigation={makeNavigation()}>
        <PressableSurface testID="surface">
          <span>card body</span>
        </PressableSurface>
      </Providers>,
    );
    const el = screen.getByTestId("surface");
    fireEvent.pointerDown(el, { pointerType: "touch", clientX: 20, clientY: 30 });
    expect(el.dataset["pressed"]).toBeUndefined();
  });

  it("lets an inner button's touch keep the surface unpressed", () => {
    const navigation = makeNavigation();
    render(<Surface navigation={navigation} />);
    const el = screen.getByTestId("surface");
    fireEvent.pointerDown(screen.getByRole("button"), { pointerType: "touch" });
    expect(el.dataset["pressed"]).toBeUndefined();
  });

  it("presses the surface for a data-presses-surface child's touch", () => {
    const navigation = makeNavigation();
    render(
      <Providers navigation={navigation}>
        <PressableSurface href="/notes/outer" testID="surface">
          <Pressable feedback="surface" testID="media" />
        </PressableSurface>
      </Providers>,
    );
    const el = screen.getByTestId("surface");
    const media = screen.getByTestId("media");
    expect(media.dataset["pressesSurface"]).toBe("");
    fireEvent.pointerDown(media, { pointerType: "touch", clientX: 20, clientY: 30 });
    expect(el.dataset["pressed"]).toBe("");
    fireEvent.pointerUp(media, { pointerType: "touch" });
    expect(el.dataset["pressed"]).toBeUndefined();
  });

  it("a nested surface's media presses only that surface", () => {
    const navigation = makeNavigation();
    render(
      <Providers navigation={navigation}>
        <PressableSurface href="/notes/outer" testID="outer">
          <PressableSurface href="/notes/inner" testID="inner">
            <Pressable feedback="surface" testID="media" />
          </PressableSurface>
        </PressableSurface>
      </Providers>,
    );
    fireEvent.pointerDown(screen.getByTestId("media"), { pointerType: "touch" });
    expect(screen.getByTestId("inner").dataset["pressed"]).toBe("");
    expect(screen.getByTestId("outer").dataset["pressed"]).toBeUndefined();
  });

  it("opens a new tab on middle click", () => {
    const navigation = makeNavigation();
    const open = vi.spyOn(globalThis, "open").mockReturnValue(null);
    render(<Surface navigation={navigation} />);
    fireEvent(
      screen.getByText("card body"),
      new MouseEvent("auxclick", { button: 1, bubbles: true }),
    );
    expect(open).toHaveBeenCalledWith("/notes/outer", "_blank", "noopener,noreferrer");
    expect(navigation.push).not.toHaveBeenCalled();
  });
});
