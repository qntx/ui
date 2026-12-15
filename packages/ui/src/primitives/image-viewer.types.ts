import type { ReactNode } from "react";

import type { MediaSource } from "../media/source";
import type { ImagePlaceholder } from "./image.types";
import type { MenuItem } from "./menu.types";

export type ImageViewerItem = {
  src: MediaSource;
  alt: string;
  /** The note's declared imeta mime when known — the viewer menu keys GIF actions off it. */
  mime?: string | undefined;
  placeholder?: ImagePlaceholder | undefined;
};

export type ImageViewerProps = {
  images: ReadonlyArray<ImageViewerItem>;
  index: number;
  open: boolean;
  onClose: () => void;
  /** Bottom chrome under the image — the note's action bar. */
  footer?: ReactNode | undefined;
  /** Web at lg and up: the collapsible right panel (the note and its replies). Ignored on native. */
  aside?: ReactNode | undefined;
  /** Items of the top-right "…" menu for the image currently shown. */
  menuItems?: ((image: ImageViewerItem) => ReadonlyArray<MenuItem>) | undefined;
  /**
   * Extra overlay content rendered inside the viewer's own modal layer — sheet hosts and other
   * floating surfaces that must present above the viewer instead of into the window behind it.
   */
  overlays?: ReactNode | undefined;
};
