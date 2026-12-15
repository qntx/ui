import type { HttpUrl, MediaSource } from "../media/source";

/**
 * Test-only brand constructors — production values come through the product's URL classifier, so
 * tests brand their fixtures directly.
 */
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- test fixtures mint the brand directly
export const testMedia = (uri: string): MediaSource => uri as MediaSource;
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- test fixtures mint the brand directly
export const testHttp = (uri: string): HttpUrl => uri as HttpUrl;
