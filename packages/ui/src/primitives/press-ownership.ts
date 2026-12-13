import { createContext } from "react";
import type { SharedValue } from "react-native-reanimated";

/**
 * The `innerDown` counters of every press target above the current one, outermost first. A press
 * target increments each of them while its finger is down so ancestors know a descendant owns the
 * touch and stay unhighlighted — UIKit semantics, where the innermost target owns the press.
 * Internal to the pressable module; not part of the package API.
 */
export const PressAncestorsContext = createContext<ReadonlyArray<SharedValue<number>>>([]);

/** Touch down on a press target: engage, and claim the touch against every ancestor. */
export function pressTouchDown(
  disabled: boolean,
  fingerDown: SharedValue<boolean>,
  inside: SharedValue<boolean>,
  claimed: SharedValue<boolean>,
  ancestors: ReadonlyArray<SharedValue<number>>,
): void {
  "worklet";
  if (disabled) {
    return;
  }
  fingerDown.set(true);
  inside.set(true);
  if (!claimed.get()) {
    claimed.set(true);
    for (const counter of ancestors) {
      counter.set(counter.get() + 1);
    }
  }
}

/** Gesture finalize (release or cancel): disengage and hand the touch back to the ancestors. */
export function pressFinalize(
  fingerDown: SharedValue<boolean>,
  claimed: SharedValue<boolean>,
  ancestors: ReadonlyArray<SharedValue<number>>,
): void {
  "worklet";
  fingerDown.set(false);
  if (claimed.get()) {
    claimed.set(false);
    for (const counter of ancestors) {
      counter.set(counter.get() - 1);
    }
  }
}

/**
 * Whether the target visually owns the press: finger down, inside the retention rect, and no
 * descendant target has claimed the touch. A press-in that arrives after the finger lifted leaves
 * `fingerDown` false and never highlights.
 */
export function pressEngaged(
  fingerDown: SharedValue<boolean>,
  inside: SharedValue<boolean>,
  innerDown: SharedValue<number>,
): boolean {
  "worklet";
  return fingerDown.get() && inside.get() && innerDown.get() === 0;
}
