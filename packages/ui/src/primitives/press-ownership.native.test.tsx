import { describe, expect, it } from "@jest/globals";
import type { SharedValue } from "react-native-reanimated";

import { pressEngaged, pressFinalize, pressTouchDown } from "./press-ownership";

const box = <T,>(initial: T): SharedValue<T> => {
  let value = initial;
  return {
    get: () => value,
    set: (next) => {
      if (typeof next !== "function") {
        value = next;
      }
    },
    get value() {
      return value;
    },
    set value(next: T) {
      value = next;
    },
    addListener: () => undefined,
    removeListener: () => undefined,
    modify: () => undefined,
  };
};

describe("press ownership", () => {
  it("touch down engages and claims every ancestor counter once", () => {
    const fingerDown = box(false);
    const inside = box(false);
    const claimed = box(false);
    const outer = box(0);
    pressTouchDown(false, fingerDown, inside, claimed, [outer]);
    expect(fingerDown.get()).toBe(true);
    expect(inside.get()).toBe(true);
    expect(outer.get()).toBe(1);
    // A second finger down on the same target must not double-claim.
    pressTouchDown(false, fingerDown, inside, claimed, [outer]);
    expect(outer.get()).toBe(1);
  });

  it("a disabled target neither engages nor claims", () => {
    const fingerDown = box(false);
    const inside = box(false);
    const claimed = box(false);
    const outer = box(0);
    pressTouchDown(true, fingerDown, inside, claimed, [outer]);
    expect(fingerDown.get()).toBe(false);
    expect(outer.get()).toBe(0);
  });

  it("finalize releases the claim exactly once", () => {
    const fingerDown = box(false);
    const inside = box(false);
    const claimed = box(false);
    const outer = box(0);
    pressTouchDown(false, fingerDown, inside, claimed, [outer]);
    pressFinalize(fingerDown, claimed, [outer]);
    expect(fingerDown.get()).toBe(false);
    expect(outer.get()).toBe(0);
    // A stray second finalize (cancel after end) must not drive the counter negative.
    pressFinalize(fingerDown, claimed, [outer]);
    expect(outer.get()).toBe(0);
  });

  it("engagement needs the finger down inside with no descendant claim", () => {
    const fingerDown = box(true);
    const inside = box(true);
    const innerDown = box(0);
    expect(pressEngaged(fingerDown, inside, innerDown)).toBe(true);
    innerDown.set(1);
    expect(pressEngaged(fingerDown, inside, innerDown)).toBe(false);
    innerDown.set(0);
    inside.set(false);
    expect(pressEngaged(fingerDown, inside, innerDown)).toBe(false);
  });

  it("a press-in arriving after the finger lifted never engages", () => {
    // The JS pressIn sets inside, but finalize already cleared fingerDown.
    const fingerDown = box(false);
    const inside = box(true);
    const innerDown = box(0);
    expect(pressEngaged(fingerDown, inside, innerDown)).toBe(false);
  });
});
