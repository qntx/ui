import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { Reveal } from "./reveal.web";

afterEach(() => {
  vi.unstubAllGlobals();
});

function transitionEnd(element: Element, propertyName: string): void {
  const event = new Event("transitionend", { bubbles: true });
  Object.defineProperty(event, "propertyName", { value: propertyName });
  fireEvent(element, event);
}

describe("Reveal (web)", () => {
  it("renders nothing until it is shown", () => {
    render(
      <Reveal shown={false}>
        <span data-testid="content" />
      </Reveal>,
    );
    expect(screen.queryByTestId("content")).toBeNull();
  });

  it("mounts the children when shown", () => {
    render(
      <Reveal shown>
        <span data-testid="content" />
      </Reveal>,
    );
    expect(screen.getByTestId("content")).not.toBeNull();
  });

  it("unmounts the children after it is hidden again", async () => {
    const view = render(
      <Reveal shown>
        <span data-testid="content" />
      </Reveal>,
    );
    view.rerender(
      <Reveal shown={false}>
        <span data-testid="content" />
      </Reveal>,
    );
    await waitFor(() => {
      expect(screen.queryByTestId("content")).toBeNull();
    });
  });

  it("keeps a travelling block inert until its own translate transition lands", async () => {
    render(
      <Reveal shown rise={100} testID="reveal">
        <span data-testid="content" />
      </Reveal>,
    );
    const wrapper = screen.getByTestId("reveal");
    const inner = screen.getByTestId("content").closest<HTMLElement>("[inert]")!;
    expect(inner).not.toBeNull();
    expect(inner).not.toBe(wrapper);
    // The wrapper never goes inert itself, or its box would stop swallowing presses.
    expect(wrapper.inert).toBe(false);
    transitionEnd(wrapper, "opacity");
    expect(inner.inert).toBe(true);
    const child = screen.getByTestId("content");
    transitionEnd(child, "translate");
    expect(inner.inert).toBe(true);
    expect(wrapper.inert).toBe(false);
    // The entrance only runs once `visible` turns true two frames in; re-firing is idempotent.
    await waitFor(() => {
      transitionEnd(wrapper, "translate");
      expect(inner.inert).toBe(false);
      expect(wrapper.inert).toBe(false);
    });
  });

  it("turns inert again as soon as it leaves", async () => {
    const view = render(
      <Reveal shown rise={100} testID="reveal">
        <span data-testid="content" />
      </Reveal>,
    );
    const wrapper = screen.getByTestId("reveal");
    const inner = screen.getByTestId("content").closest<HTMLElement>("[inert]")!;
    // The entrance only runs once `visible` turns true two frames in; re-firing is idempotent.
    await waitFor(() => {
      transitionEnd(wrapper, "translate");
      expect(inner.inert).toBe(false);
    });
    expect(wrapper.inert).toBe(false);
    view.rerender(
      <Reveal shown={false} rise={100} testID="reveal">
        <span data-testid="content" />
      </Reveal>,
    );
    expect(screen.getByTestId("content").closest("[inert]")).not.toBeNull();
    expect(wrapper.inert).toBe(false);
  });

  it("never turns a fade-only block inert", () => {
    render(
      <Reveal shown testID="reveal">
        <span data-testid="content" />
      </Reveal>,
    );
    expect(screen.getByTestId("content").closest("[inert]")).toBeNull();
  });

  it("lands a travelling block as soon as it is visible under reduced motion", async () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockImplementation((query: string) => ({
        matches: query === "(prefers-reduced-motion: reduce)",
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        onchange: null,
        dispatchEvent: vi.fn(),
      })),
    );
    render(
      <Reveal shown rise={100} testID="reveal">
        <span data-testid="content" />
      </Reveal>,
    );
    await waitFor(() => {
      expect(screen.getByTestId("content").closest("[inert]")).toBeNull();
    });
  });
});
