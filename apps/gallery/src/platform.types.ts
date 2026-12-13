import type { ResolvedTheme } from "@qntx/ui";

export type GalleryPlatform = "web" | "ios" | "android";

/** Reads the document's resolved theme once, as the per-state toggle's initial value. */
export type UseResolvedTheme = () => ResolvedTheme;
