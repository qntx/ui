import { Asset } from "expo-asset";

import emojiModule from "./dev-emoji.gif";
import landscapeModule from "./dev-photo-landscape.png";
import portraitModule from "./dev-photo-portrait.png";
import squareModule from "./dev-photo-square.png";
import { mediaHost } from "./loopback";
import type { PhotoFixtureSources } from "./photo-sources.types";

// Metro serves `uri` over http in dev; event tags/imeta require absolute http(s) URLs, and the
// content lexer only treats dotted hosts as media — bare `localhost` becomes `127.0.0.1`, which
// still reaches Metro since it listens on all interfaces.
const assetUrl = (uri: string): string => mediaHost(uri, "127.0.0.1");

export const PHOTO_SOURCES: PhotoFixtureSources = {
  landscape: assetUrl(Asset.fromModule(landscapeModule).uri),
  portrait: assetUrl(Asset.fromModule(portraitModule).uri),
  square: assetUrl(Asset.fromModule(squareModule).uri),
  animatedEmoji: assetUrl(Asset.fromModule(emojiModule).uri),
};
