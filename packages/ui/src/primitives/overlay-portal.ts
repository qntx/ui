import { createContext } from "react";

/**
 * Surfaces that paint their own topmost window (the image viewer's lightbox portal, z-index 9999)
 * provide a container element here so portaled overlays — sheets, menus — mount inside that layer
 * instead of `document.body`, where the design-system z-tokens (≤60) would leave them unreachable
 * under it. The container is a mount node only and never carries a theme scope: only
 * ScopedThemePortal inside the mount node copies the scope of a non-root overlay.
 */
export const OverlayPortalContext = createContext<HTMLElement | undefined>(undefined);
