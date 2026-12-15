import { createContext, use } from "react";
import type { Context } from "react";

import type { BlurTargetRef } from "./blur-target.types";

/**
 * Dimezis blur on Android needs every glass surface to name the view whose pixels it samples, and a
 * blur view can never sample its own ancestor — so the tree carries two scoped slots instead of one
 * global ref. `BlurTargetProvider` + `BlurTarget` mark a screen's sampled region: surfaces rendered
 * next to it (the header row floating above the list) read the ref through `useBlurTarget`, while
 * content inside the region gets the context reset so a surface inside the feed can never attach to
 * its own ancestor. `ChromeBlurTargetProvider` + `ScreenBlurTarget` solve the opposite direction
 * for chrome outside every screen (the floating tab bar): each focused screen registers its sampled
 * region's ref object into a stack slot the bar reads via `useChromeBlurTarget`.
 */
export const BlurTargetContext: Context<BlurTargetRef | undefined> = createContext<
  BlurTargetRef | undefined
>(undefined);

type ChromeBlurTargetRegistry = {
  target: BlurTargetRef | undefined;
  register: (target: BlurTargetRef) => () => void;
};

export const ChromeBlurTargetContext: Context<ChromeBlurTargetRegistry | undefined> = createContext<
  ChromeBlurTargetRegistry | undefined
>(undefined);

/** The surface's blur source, or `undefined` where no valid target exists (→ solid fallback). */
export function useBlurTarget(): BlurTargetRef | undefined {
  return use(BlurTargetContext);
}

/**
 * The focused screen's sampled region — for glass chrome rendered outside every screen. Returns the
 * screen's own ref object: React clears a deleted screen's ref before any surface mounting in the
 * same commit reads it, so expo-blur never resolves a deleted node.
 */
export function useChromeBlurTarget(): BlurTargetRef | undefined {
  return use(ChromeBlurTargetContext)?.target;
}
