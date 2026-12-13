// `?no-inline` keeps the gif a real file URL — a data: source fails the NIP-30 http(s) check and
// renders as the literal shortcode.
import emojiUrl from "./dev-emoji.gif?no-inline";
import landscapeUrl from "./dev-photo-landscape.png";
import portraitUrl from "./dev-photo-portrait.png";
import squareUrl from "./dev-photo-square.png";
import { mediaHost } from "./loopback";
import type { PhotoFixtureSources } from "./photo-sources.types";

// Bundled assets come back as paths; event tags/imeta require absolute http(s) URLs. The content
// lexer only treats dotted hosts as media — bare `localhost` is not one — so loopback URLs get a
// `media.localhost` host: `*.localhost` resolves to loopback over both address families (RFC 6761)
// and Vite allows it by default. Any other host stays as it is.
const assetUrl = (path: string): string =>
  mediaHost(new URL(path, globalThis.location.href).href, "media.localhost");

export const PHOTO_SOURCES: PhotoFixtureSources = {
  landscape: assetUrl(landscapeUrl),
  portrait: assetUrl(portraitUrl),
  square: assetUrl(squareUrl),
  animatedEmoji: assetUrl(emojiUrl),
};
