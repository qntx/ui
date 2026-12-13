import { lazy, Suspense } from "react";
import type { ReactElement } from "react";

import type { ImageViewerProps } from "./image-viewer.types";

// The viewer implementation and the YARL stylesheet load on first open so the main chunk stays
// free of them.
const LazyLightbox = lazy(async () => {
  const [lightbox] = await Promise.all([
    import("./image-viewer-impl"),
    import("yet-another-react-lightbox/styles.css"),
  ]);
  return { default: lightbox.ImageViewerImpl };
});

export function ImageViewer(props: ImageViewerProps): ReactElement | undefined {
  if (!props.open) {
    return undefined;
  }
  return (
    <Suspense fallback={undefined}>
      <LazyLightbox {...props} />
    </Suspense>
  );
}
