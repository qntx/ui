import type { ReactElement } from "react";

import { ImageViewerImpl } from "./image-viewer-impl";
import type { ImageViewerProps } from "./image-viewer.types";

/**
 * The fullscreen gallery (ADR-029): the heavy implementation lives in `image-viewer-impl` so the
 * web side can lazy-load it.
 */
export function ImageViewer(props: ImageViewerProps): ReactElement | undefined {
  return <ImageViewerImpl {...props} />;
}
