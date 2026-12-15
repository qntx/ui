import { createContext } from "react";

/**
 * Surfaces that paint their own topmost window (the image viewer's lightbox portal, z-index 9999)
 * provide a container element here so portaled overlays — sheets, menus — mount inside that layer
 * instead of `document.body`, where the design-system z-tokens (≤60) would leave them unreachable
 * under it.
 */
export const OverlayPortalContext = createContext<HTMLElement | undefined>(undefined);
