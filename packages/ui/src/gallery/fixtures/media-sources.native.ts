import { Asset } from "expo-asset";

import { ownedSource } from "../../media/source";
import type { MediaFixtureSources } from "./media-sources.types";
import videoModule from "./test-pattern.mp4";
import audioModule from "./test-tone.m4a";

const videoAsset = Asset.fromModule(videoModule);
const audioAsset = Asset.fromModule(audioModule);

// Bundled assets expose a local file URI synchronously; Metro serves `uri` in dev.
export const MEDIA_SOURCES: MediaFixtureSources = {
  video: ownedSource(videoAsset.localUri ?? videoAsset.uri),
  audio: ownedSource(audioAsset.localUri ?? audioAsset.uri),
};
