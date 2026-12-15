import { createContext, use, useState } from "react";

/** Applies a state change that grows the current list item in place (Show more, reveals). */
export type GrowInPlace = (grow: () => void) => void;

/** Outside a List there is no scroll anchoring to suspend, so the growth applies at once. */
export const GrowInPlaceContext = createContext<GrowInPlace>((grow) => {
  grow();
});

/**
 * Wraps a user-driven expansion of the enclosing list item so it grows downward from where it
 * stands. Without it a list keeping its visible content in place anchors on the first fully visible
 * row: an item whose top is scrolled off would push the content above instead and seem to open
 * upward.
 */
export function useGrowInPlace(): GrowInPlace {
  return use(GrowInPlaceContext);
}

/** Upper bound on waiting for the list to report the grown content size. */
const SETTLE_FALLBACK_MS = 500;

/**
 * The list side of {@link useGrowInPlace}. The hold and the growth land in one commit: LegendList
 * reads its props during render, so its position maintenance is already off when the grown item's
 * layout arrives and nothing compensates the growth. `settled` (the list's next content-size
 * report, sent once the new positions are laid out) or the fallback timer turns maintenance back
 * on.
 */
export function useGrowInPlaceHold(): {
  suspended: boolean;
  growInPlace: GrowInPlace;
  settled: () => void;
} {
  const [suspended, setSuspended] = useState(false);
  const settled = (): void => {
    setSuspended(false);
  };
  return {
    suspended,
    growInPlace: (grow) => {
      setSuspended(true);
      grow();
      setTimeout(settled, SETTLE_FALLBACK_MS);
    },
    settled,
  };
}
