import type { GalleryPlatform, UseResolvedTheme } from "./platform.types";

export const GALLERY_PLATFORM: GalleryPlatform = "web";

export const useResolvedTheme: UseResolvedTheme = () =>
  globalThis.document?.documentElement.dataset["theme"] === "dark" ? "dark" : "light";
