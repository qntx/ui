/**
 * Branded URL types. A product's URL classifier declares the same brands (string-literal keys, not
 * `unique symbol`), so its classified values are interchangeable with these.
 *
 * Ui never mints the remote brands: a `MediaUrl` or `HttpUrl` can only arrive from the product's
 * classifier. The two constructors below cover the only values ui may brand itself — its own
 * bundled/generated assets and in-app paths.
 */

/** A canonical `http:`/`https:` URL — produced only by a core classifier. */
export type HttpUrl = string & { readonly __url: "http" };

/** An {@link HttpUrl} allowed into image/video/audio sinks. */
export type MediaUrl = string & { readonly __url: "http"; readonly __media: true };

/** A URI the app itself created — picked files, `blob:` previews, generated art. */
export type LocalUri = string & { readonly __url: "local" };

/** Everything a media sink accepts: a classified remote media URL or an app-owned local URI. */
export type MediaSource = MediaUrl | LocalUri;

/** An in-app path such as `/settings` — the only href the router may navigate to. */
export type AppHref = `/${string}`;

/**
 * `value` as an {@link AppHref} when it really is an in-app path — a leading `/` but not `//` (a
 * protocol-relative URL is remote) — else `undefined`. The adapter boundary where a router only
 * yields `string` runs every href through this.
 */
export function appHref(value: string): AppHref | undefined {
  if (!value.startsWith("/") || value.startsWith("//")) {
    return undefined;
  }
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the guard just proved the path shape
  return value as AppHref;
}

/**
 * A media URI ui owns outright — bundled art (the grain texture), generated-art data URIs, Fluent
 * emoji CDN/bundled sources and gallery fixtures. Package-internal: never exported from the index.
 */
export function ownedSource(uri: string): MediaSource {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the caller asserts the uri is app-owned
  return uri as LocalUri;
}
