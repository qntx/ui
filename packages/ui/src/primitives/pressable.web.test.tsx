import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { Pressable } from "./pressable";

describe("Pressable (web)", () => {
  it("renders a button with type button", () => {
    render(
      <Pressable feedback="control" testID="p">
        tap
      </Pressable>,
    );
    const el = screen.getByRole("button");
    expect(el.tagName).toBe("BUTTON");
    expect(el.getAttribute("type")).toBe("button");
  });

  it("calls onPress on click", () => {
    const onPress = vi.fn();
    render(
      <Pressable feedback="control" onPress={onPress}>
        tap
      </Pressable>,
    );
    fireEvent.click(screen.getByRole("button"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("leaves a press inside a nested control to that control", () => {
    const outer = vi.fn();
    const inner = vi.fn();
    render(
      <Pressable feedback="control" onPress={outer} testID="outer">
        <Pressable feedback="control" onPress={inner} testID="inner">
          inner
        </Pressable>
      </Pressable>,
    );
    fireEvent.click(screen.getByTestId("inner"));
    expect(inner).toHaveBeenCalledTimes(1);
    expect(outer).not.toHaveBeenCalled();
    // Non-interactive content still resolves to the wrapping pressable.
    fireEvent.click(screen.getByTestId("outer"));
    expect(outer).toHaveBeenCalledTimes(1);
  });

  it("calls onLongPress on context menu and prevents default", () => {
    const onLongPress = vi.fn();
    render(
      <Pressable feedback="control" onLongPress={onLongPress}>
        tap
      </Pressable>,
    );
    const event = fireEvent.contextMenu(screen.getByRole("button"));
    expect(onLongPress).toHaveBeenCalledTimes(1);
    expect(event).toBe(false);
  });

  it("does not call onPress when disabled", () => {
    const onPress = vi.fn();
    render(
      <Pressable feedback="control" onPress={onPress} disabled>
        tap
      </Pressable>,
    );
    const el = screen.getByRole("button");
    expect(el).toHaveProperty("disabled", true);
    fireEvent.click(el);
    expect(onPress).not.toHaveBeenCalled();
  });

  it("does not emit a role attribute for the default button role", () => {
    render(
      <Pressable feedback="control" testID="p">
        tap
      </Pressable>,
    );
    const el = screen.getByRole("button");
    expect(el.getAttribute("role")).toBeNull();
  });

  it("maps role and state attributes", () => {
    render(
      <Pressable feedback="control" role="tab" selected testID="p">
        tab
      </Pressable>,
    );
    const el = screen.getByRole("tab");
    expect(el.getAttribute("aria-selected")).toBe("true");
  });

  it("emits aria-selected only for selectable roles", () => {
    render(
      <Pressable feedback="control" selected testID="p">
        tap
      </Pressable>,
    );
    expect(screen.getByTestId("p").getAttribute("aria-selected")).toBeNull();
  });

  it("maps checked for checkbox role", () => {
    render(<Pressable feedback="control" role="checkbox" checked testID="p" />);
    expect(screen.getByRole("checkbox").getAttribute("aria-checked")).toBe("true");
  });

  it("does not emit aria-checked for non-checkable roles", () => {
    render(
      <Pressable feedback="control" role="tab" checked testID="p">
        tab
      </Pressable>,
    );
    expect(screen.getByTestId("p").getAttribute("aria-checked")).toBeNull();
  });
});
