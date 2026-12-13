import { ownedSource } from "../../media/source";
import audioUrl from "./dev-audio.webm";
import videoUrl from "./dev-video.webm";
import { mediaHost } from "./loopback";
import type { MediaFixtureSources } from "./media-sources.types";

// WebM/Opus fixtures: Playwright's Chromium ships no H.264/AAC decoders. Like the photo
// fixtures, event tags need an absolute loopback URL with the current preview port.
const assetUrl = (path: string): string =>
  mediaHost(new URL(path, globalThis.location.href).href, "media.localhost");

export const MEDIA_SOURCES: MediaFixtureSources = {
  video: ownedSource(assetUrl(videoUrl)),
  audio: ownedSource(assetUrl(audioUrl)),
};
