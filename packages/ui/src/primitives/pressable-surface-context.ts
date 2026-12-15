import { createContext } from "react";

/**
 * What a media tap target inside a card surface forwards: its own press-in/out, so the whole card
 * shows the surface's press scale while the finger rests on the media.
 */
export type SurfacePress = {
  pressIn: () => void;
  pressOut: () => void;
};

/** Provided by `PressableSurface` on native; web surfaces read `data-presses-surface` instead. */
export const SurfacePressContext = createContext<SurfacePress | undefined>(undefined);
