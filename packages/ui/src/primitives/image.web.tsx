import { decode as decodeBlurhash } from "blurhash";
import type { ReactElement } from "react";
import { useLayoutEffect, useRef, useState } from "react";
import { rgbaToDataURL, thumbHashToDataURL } from "thumbhash";

import { useCn } from "../provider/ui-hooks";
import type { ImagePlaceholder, ImageProps } from "./image.types";

const CACHE_LIMIT = 200;
const PLACEHOLDER_SIZE = 32;
const cache = new Map<string, string>();

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.codePointAt(i) ?? 0;
  }
  return bytes;
}

function decode(placeholder: ImagePlaceholder): string | undefined {
  if (placeholder.thumbhash !== undefined) {
    return thumbHashToDataURL(base64ToBytes(placeholder.thumbhash));
  }
  if (placeholder.blurhash !== undefined) {
    const pixels = decodeBlurhash(placeholder.blurhash, PLACEHOLDER_SIZE, PLACEHOLDER_SIZE);
    return rgbaToDataURL(PLACEHOLDER_SIZE, PLACEHOLDER_SIZE, pixels);
  }
  return undefined;
}

function placeholderDataUrl(placeholder: ImagePlaceholder | undefined): string | undefined {
  if (placeholder === undefined) {
    return undefined;
  }
  const key = placeholder.thumbhash ?? placeholder.blurhash;
  if (key === undefined) {
    return undefined;
  }
  const hit = cache.get(key);
  if (hit !== undefined) {
    cache.delete(key);
    cache.set(key, hit);
    return hit;
  }
  const url = decode(placeholder);
  if (url === undefined) {
    return undefined;
  }
  cache.set(key, url);
  if (cache.size > CACHE_LIMIT) {
    const oldest = cache.keys().next();
    if (oldest.done !== true) {
      cache.delete(oldest.value);
    }
  }
  return url;
}

export function Image({
  src,
  alt,
  placeholder,
  contentFit = "cover",
  priority = "normal",
  aspectRatio,
  blurRadius,
  onLoad,
  onError,
  className,
  testID,
}: ImageProps): ReactElement {
  const cn = useCn();
  // The decoded placeholder is deterministic per hash; the module cache only
  // memoizes it, so reading it during render stays pure.
  const placeholderUrl = placeholderDataUrl(placeholder);
  const [loadedSrc, setLoadedSrc] = useState<string>();
  const loaded = loadedSrc === src;
  const showPlaceholder = placeholderUrl !== undefined && !loaded;
  const imgRef = useRef<HTMLImageElement>(null);
  const settledSrc = useRef<string | undefined>(undefined);

  // A cached or instantly-resolved src can settle before React attaches the
  // load/error handlers, leaving them unfired forever. Check `complete` after
  // mount and reconcile: naturalWidth > 0 means loaded, otherwise failed.
  // `settledSrc` is shared with the element handlers so each callback fires at
  // most once per src whichever path wins.
  useLayoutEffect(() => {
    const img = imgRef.current;
    if (img === null || !img.complete || settledSrc.current === src) {
      return;
    }
    settledSrc.current = src;
    if (img.naturalWidth === 0) {
      onError?.();
    } else {
      setLoadedSrc(src);
      onLoad?.({ width: img.naturalWidth, height: img.naturalHeight });
    }
  }, [src, onLoad, onError]);

  return (
    <span
      className={cn("relative block overflow-hidden", className)}
      data-testid={testID}
      style={{
        ...(aspectRatio === undefined ? {} : { aspectRatio: `${aspectRatio}` }),
        ...(showPlaceholder
          ? {
              backgroundImage: `url("${placeholderUrl}")`,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }
          : {}),
      }}
    >
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        loading={priority === "high" ? "eager" : "lazy"}
        decoding="async"
        fetchPriority={priority === "normal" ? "auto" : priority}
        onLoad={() => {
          setLoadedSrc(src);
          if (settledSrc.current === src) {
            return;
          }
          settledSrc.current = src;
          const img = imgRef.current;
          if (img !== null) {
            onLoad?.({ width: img.naturalWidth, height: img.naturalHeight });
          }
        }}
        onError={() => {
          if (settledSrc.current === src) {
            return;
          }
          settledSrc.current = src;
          onError?.();
        }}
        className="absolute inset-0 size-full"
        style={{
          objectFit: contentFit,
          ...(blurRadius === undefined ? {} : { filter: `blur(${blurRadius}px)` }),
        }}
      />
    </span>
  );
}
