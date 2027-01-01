import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { ReactElement } from "react";

import { useCn } from "../provider/ui-hooks";
import { resolveEmojiVisual } from "./emoji-resolve";
import { EMOJI_BOX_CLASS, EMOJI_TEXT_CLASS } from "./emoji-size";
import { safeEmojiUrl } from "./emoji-url";
import type { EmojiProps } from "./emoji.types";
import { useAnimated } from "./use-animated";
import { useEmojiAssets } from "./use-emoji-assets";
import { useEmojiResolution } from "./use-emoji-resolution";

type ReplaySource =
  | { readonly generation: number; readonly kind: "blob"; readonly url: string }
  | { readonly generation: number; readonly kind: "fallback" };

type ReplayBlobResult =
  | { readonly kind: "blob"; readonly blob: Blob }
  | { readonly kind: "fallback" };

type InflightEntry = {
  readonly controller: AbortController;
  promise: Promise<ReplayBlobResult>;
  consumers: number;
  settled: boolean;
};

type ReplayBlobLease = {
  readonly promise: Promise<ReplayBlobResult>;
  readonly release: () => void;
};

const MAX_CACHE_ENTRIES = 64;
const resolvedBlobs = new Map<string, Blob>();
const inflight = new Map<string, InflightEntry>();
const noopRelease = (): void => undefined;

function cacheBlob(key: string, blob: Blob): void {
  if (resolvedBlobs.has(key)) {
    resolvedBlobs.delete(key);
  }
  resolvedBlobs.set(key, blob);
  if (resolvedBlobs.size > MAX_CACHE_ENTRIES) {
    const oldest = resolvedBlobs.keys().next().value;
    if (oldest !== undefined) {
      resolvedBlobs.delete(oldest);
    }
  }
}

function dataUrlToBlob(url: string): Blob | undefined {
  const comma = url.indexOf(",");
  if (comma === -1) {
    return undefined;
  }
  const header = url.slice(5, comma);
  const payload = url.slice(comma + 1);
  const semi = header.indexOf(";");
  const mime = (semi === -1 ? header : header.slice(0, semi)).trim() || "application/octet-stream";
  const isBase64 = header.toLowerCase().includes(";base64");
  try {
    if (isBase64) {
      const binary = globalThis.atob(payload);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.codePointAt(i) ?? 0;
      }
      return bytes.byteLength > 0 ? new Blob([bytes], { type: mime }) : undefined;
    }
    const decoded = decodeURIComponent(payload);
    const blob = new Blob([decoded], { type: mime });
    return blob.size > 0 ? blob : undefined;
  } catch {
    return undefined;
  }
}

async function cancelBodySafely(res: Response): Promise<void> {
  if (res.body === null) {
    return;
  }
  try {
    await res.body.cancel();
  } catch {
    // Ignore cancellation failures from already-aborted or detached streams.
  }
}

async function readBlobSafely(res: Response): Promise<Blob | undefined> {
  try {
    return await res.blob();
  } catch {
    return undefined;
  }
}

async function readBlobWithAbort(res: Response, signal: AbortSignal): Promise<Blob | undefined> {
  if (signal.aborted) {
    void cancelBodySafely(res);
    return undefined;
  }
  let onAbort: (() => void) | undefined;
  const aborted = new Promise<undefined>((resolve) => {
    onAbort = () => {
      void cancelBodySafely(res);
      resolve(undefined);
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
  try {
    const blob = await Promise.race([readBlobSafely(res), aborted]);
    return signal.aborted ? undefined : blob;
  } finally {
    if (onAbort !== undefined) {
      signal.removeEventListener("abort", onAbort);
    }
  }
}

function discardResponse(res: Response | undefined, controller: AbortController): void {
  if (res !== undefined) {
    void cancelBodySafely(res);
  }
  if (!controller.signal.aborted) {
    controller.abort();
  }
}

async function fetchAnimatedBlob(src: string, entry: InflightEntry): Promise<ReplayBlobResult> {
  let res: Response | undefined;
  try {
    res = await globalThis.fetch(src, {
      cache: "force-cache",
      credentials: "omit",
      signal: entry.controller.signal,
    });
    if (entry.controller.signal.aborted || !res.ok || res.type === "opaque") {
      discardResponse(res, entry.controller);
      return { kind: "fallback" };
    }
    const blob = await readBlobWithAbort(res, entry.controller.signal);
    if (entry.controller.signal.aborted || blob === undefined || blob.size === 0) {
      discardResponse(res, entry.controller);
      return { kind: "fallback" };
    }
    cacheBlob(src, blob);
    return { kind: "blob", blob };
  } catch {
    discardResponse(res, entry.controller);
    return { kind: "fallback" };
  } finally {
    entry.settled = true;
    if (inflight.get(src) === entry) {
      inflight.delete(src);
    }
  }
}

function acquireAnimatedBlob(src: string): ReplayBlobLease {
  if (
    globalThis.URL === undefined ||
    typeof globalThis.URL.createObjectURL !== "function" ||
    typeof globalThis.URL.revokeObjectURL !== "function"
  ) {
    return { promise: Promise.resolve({ kind: "fallback" }), release: noopRelease };
  }

  const cached = resolvedBlobs.get(src);
  if (cached !== undefined) {
    cacheBlob(src, cached);
    return { promise: Promise.resolve({ kind: "blob", blob: cached }), release: noopRelease };
  }

  if (src.startsWith("data:")) {
    const blob = dataUrlToBlob(src);
    if (blob !== undefined) {
      cacheBlob(src, blob);
      return { promise: Promise.resolve({ kind: "blob", blob }), release: noopRelease };
    }
    return { promise: Promise.resolve({ kind: "fallback" }), release: noopRelease };
  }

  let entry = inflight.get(src);
  if (entry === undefined) {
    if (typeof globalThis.fetch !== "function") {
      return { promise: Promise.resolve({ kind: "fallback" }), release: noopRelease };
    }
    entry = {
      controller: new AbortController(),
      promise: Promise.resolve({ kind: "fallback" }),
      consumers: 0,
      settled: false,
    };
    inflight.set(src, entry);
    entry.promise = fetchAnimatedBlob(src, entry);
  }

  const leased = entry;
  leased.consumers += 1;
  let released = false;
  const release = (): void => {
    if (released) {
      return;
    }
    released = true;
    leased.consumers -= 1;
    if (!leased.settled && leased.consumers <= 0) {
      if (inflight.get(src) === leased) {
        inflight.delete(src);
      }
      leased.controller.abort();
    }
  };
  return { promise: leased.promise, release };
}

/** Renders a Unicode emoji via injected assets, falling back cleanly to the system glyph. */
export function Emoji({
  glyph,
  alt,
  size = "md",
  animate = false,
  decorative = false,
  className,
  testID,
}: EmojiProps): ReactElement {
  const cn = useCn();
  const instanceId = useId();
  const assets = useEmojiAssets();
  const resolution = useEmojiResolution(glyph);
  const slotId = `${resolution?.type === "animated" ? resolution.key : glyph}:${instanceId}`;
  const durationMs = resolution?.type === "animated" ? resolution.animated.durationMs : undefined;
  const animatedCandidate =
    resolution?.type === "animated" && assets !== undefined
      ? safeEmojiUrl(assets.animated(resolution.animated.sha256))
      : undefined;
  const [failedAnimSrc, setFailedAnimSrc] = useState<string | undefined>(undefined);
  const [failedStillSrc, setFailedStillSrc] = useState<string | undefined>(undefined);
  const [replayNonce, setReplayNonce] = useState(0);
  const [replaySource, setReplaySource] = useState<ReplaySource | undefined>(undefined);
  const imgRef = useRef<HTMLImageElement>(null);
  const lastRestartKeyRef = useRef<string | undefined>(undefined);
  const activeObjectUrlRef = useRef<string | undefined>(undefined);
  const canAnimate =
    animate && animatedCandidate !== undefined && failedAnimSrc !== animatedCandidate;
  const {
    playing,
    generation,
    replayNonce: activeReplayNonce,
    notifyLoaded,
  } = useAnimated(slotId, canAnimate, {
    durationMs,
    replayNonce,
  });
  const canReplay = canAnimate && !decorative;
  const replay = (): void => {
    setReplayNonce((n) => n + 1);
  };

  const label = alt ?? glyph;
  const visual = resolveEmojiVisual(glyph, resolution, assets, playing, undefined);
  const isFailed =
    visual.kind === "image" && (failedAnimSrc === visual.src || failedStillSrc === visual.src);
  const showImage = visual.kind === "image" && !isFailed;
  const broken = isFailed;
  const animatedSrc = showImage && visual.animated ? visual.src : undefined;
  const needsIsolatedReplay = animatedSrc !== undefined && activeReplayNonce > 0 && generation > 0;
  const activeReplay =
    needsIsolatedReplay && replaySource?.generation === generation ? replaySource : undefined;
  const pendingReplay = needsIsolatedReplay && activeReplay === undefined;

  useEffect(() => {
    if (!needsIsolatedReplay || animatedSrc === undefined) {
      return undefined;
    }
    let cancelled = false;
    let objectUrl: string | undefined;
    const lease = acquireAnimatedBlob(animatedSrc);
    const resolveReplay = async (): Promise<void> => {
      const result = await lease.promise;
      lease.release();
      if (cancelled) {
        return;
      }
      if (result.kind === "blob") {
        objectUrl = URL.createObjectURL(result.blob);
        activeObjectUrlRef.current = objectUrl;
        setReplaySource({ generation, kind: "blob", url: objectUrl });
        return;
      }
      setReplaySource({ generation, kind: "fallback" });
    };
    void resolveReplay();
    return () => {
      cancelled = true;
      lease.release();
      if (objectUrl !== undefined && activeObjectUrlRef.current === objectUrl) {
        activeObjectUrlRef.current = undefined;
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [animatedSrc, generation, needsIsolatedReplay]);

  const restartSrc =
    activeReplay?.kind === "blob"
      ? activeReplay.url
      : activeReplay?.kind === "fallback"
        ? animatedSrc
        : undefined;
  const restartKey =
    activeReplay !== undefined && restartSrc !== undefined
      ? `${generation}:${activeReplay.kind}`
      : undefined;

  useLayoutEffect(() => {
    if (
      restartSrc === undefined ||
      restartKey === undefined ||
      lastRestartKeyRef.current === restartKey
    ) {
      return;
    }
    const img = imgRef.current;
    if (img === null) {
      return;
    }
    lastRestartKeyRef.current = restartKey;
    // Force a fresh post-layout frame-0 decode in WebKit (even for blob: URLs, which can
    // otherwise skip frame 0 on initial mount) and fallback single-instance replays.
    img.removeAttribute("src");
    img.getBoundingClientRect();
    img.setAttribute("src", restartSrc);
  }, [restartKey, restartSrc]);

  const boxClass = cn(
    "inline-flex shrink-0 items-center justify-center overflow-hidden align-middle",
    EMOJI_BOX_CLASS[size],
    className,
  );
  const glyphClass = cn(
    "inline-flex shrink-0 items-center justify-center align-middle leading-none",
    EMOJI_BOX_CLASS[size],
    EMOJI_TEXT_CLASS[size],
    className,
  );

  if (pendingReplay && visual.kind === "image") {
    const stillVisual = resolveEmojiVisual(glyph, resolution, assets, false, undefined);
    const stillValid = stillVisual.kind === "image" && failedStillSrc !== stillVisual.src;
    const inner = stillValid ? (
      <img
        key="replay-pending-still"
        src={stillVisual.src}
        alt={decorative ? "" : label}
        decoding="async"
        draggable={false}
        className="size-full object-contain"
      />
    ) : (
      glyph
    );
    if (canReplay) {
      return (
        // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- decorative replay only; keyboard interaction belongs to the enclosing control
        <span
          data-slot="emoji"
          data-animated="true"
          data-testid={testID}
          onClick={replay}
          className={stillValid ? boxClass : glyphClass}
        >
          {inner}
        </span>
      );
    }
    return (
      <span
        data-slot="emoji"
        data-animated="true"
        data-testid={testID}
        aria-hidden={decorative ? true : undefined}
        className={stillValid ? boxClass : glyphClass}
      >
        {inner}
      </span>
    );
  }

  if (showImage) {
    const imgKey =
      activeReplay?.kind === "blob"
        ? `anim-${generation}`
        : activeReplay?.kind === "fallback"
          ? `anim-fallback-${generation}`
          : "default";
    const imgSrc = activeReplay?.kind === "blob" ? activeReplay.url : visual.src;
    const imgNode = (
      <img
        key={imgKey}
        ref={imgRef}
        src={imgSrc}
        alt={decorative ? "" : label}
        decoding={visual.animated ? "sync" : "async"}
        draggable={false}
        onLoad={
          visual.animated
            ? () => {
                notifyLoaded(generation);
              }
            : undefined
        }
        onError={() => {
          if (visual.animated) {
            if (activeReplay?.kind === "blob") {
              if (activeObjectUrlRef.current === activeReplay.url) {
                activeObjectUrlRef.current = undefined;
                URL.revokeObjectURL(activeReplay.url);
              }
              setReplaySource({ generation, kind: "fallback" });
              return;
            }
            setFailedAnimSrc(visual.src);
          } else {
            setFailedStillSrc(visual.src);
          }
        }}
        className="size-full object-contain"
      />
    );
    if (canReplay) {
      return (
        // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- decorative replay only; keyboard interaction belongs to the enclosing control
        <span
          data-slot="emoji"
          data-animated={visual.animated ? "true" : undefined}
          data-still={visual.animated ? undefined : "true"}
          data-testid={testID}
          onClick={replay}
          className={boxClass}
        >
          {imgNode}
        </span>
      );
    }
    return (
      <span
        data-slot="emoji"
        data-animated={visual.animated ? "true" : undefined}
        data-still={visual.animated ? undefined : "true"}
        data-testid={testID}
        aria-hidden={decorative ? true : undefined}
        className={boxClass}
      >
        {imgNode}
      </span>
    );
  }
  if (canReplay) {
    return (
      // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- decorative replay only; keyboard interaction belongs to the enclosing control
      <span
        data-slot="emoji"
        data-still="true"
        data-broken={broken ? "true" : undefined}
        data-testid={testID}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- glyph fallback text has no <img> element
        role="img"
        aria-label={label}
        onClick={replay}
        className={glyphClass}
      >
        {glyph}
      </span>
    );
  }

  return (
    <span
      data-slot="emoji"
      data-still="true"
      data-broken={broken ? "true" : undefined}
      data-testid={testID}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : label}
      aria-hidden={decorative ? true : undefined}
      className={glyphClass}
    >
      {glyph}
    </span>
  );
}
