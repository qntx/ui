import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { Entrance } from "./entrance";

function stubAnimationFrames(): { flush: () => void } {
  let nextId = 0;
  const callbacks = new Map<number, FrameRequestCallback>();
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback): number => {
    nextId += 1;
    callbacks.set(nextId, callback);
    return nextId;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number): void => {
    callbacks.delete(id);
  });
  return {
    flush: (): void => {
      const pending = [...callbacks.values()];
      callbacks.clear();
      for (const callback of pending) {
        callback(0);
      }
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Entrance (web)", () => {
  it("starts below and transparent, then enters after two animation frames", () => {
    const frames = stubAnimationFrames();
    render(
      <Entrance delay={40} rise={8}>
        <span>Hello</span>
      </Entrance>,
    );
    const block = screen.getByText("Hello").parentElement;
    expect(block?.style.opacity).toBe("0");
    expect(block?.style.translate).toBe("0 8px");
    expect(block?.style.transitionDelay).toBe("40ms");

    act(() => frames.flush());
    expect(block?.style.opacity).toBe("0");
    act(() => frames.flush());
    expect(block?.style.opacity).toBe("1");
    expect(block?.style.translate).toBe("0 0");
  });

  it("uses the standard rise and no delay by default", () => {
    stubAnimationFrames();
    render(
      <Entrance>
        <span>Hello</span>
      </Entrance>,
    );
    const block = screen.getByText("Hello").parentElement;
    expect(block?.style.translate).toBe("0 12px");
    expect(block?.style.transitionDelay).toBe("0ms");
  });
});
