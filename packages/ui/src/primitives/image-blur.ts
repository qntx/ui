import { createContext } from "react";

/**
 * Blur radius an ancestor asks `Image` to apply — the sensitive-content cover uses it to blur the
 * media itself (a `BlurView` over it would hide the image behind its opaque material in dark mode).
 * `0` means no forced blur; an explicit `blurRadius` prop always wins.
 */
export const ImageBlurContext = createContext(0);
