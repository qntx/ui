import { Asset } from "expo-asset";

import { ownedSource } from "../../media/source";
import audioModule from "./dev-audio.m4a";
import videoModule from "./dev-video.mp4";
import type { MediaFixtureSources } from "./media-sources.types";

const videoAsset = Asset.fromModule(videoModule);
const audioAsset = Asset.fromModule(audioModule);

// Bundled assets expose a local file URI synchronously; Metro serves `uri` in dev.
export const MEDIA_SOURCES: MediaFixtureSources = {
  video: ownedSource(videoAsset.localUri ?? videoAsset.uri),
  audio: ownedSource(audioAsset.localUri ?? audioAsset.uri),
};
