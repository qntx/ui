import { appHref } from "../media/source";
import type { AppHref, HttpUrl } from "../media/source";

export type LinkTarget =
  | { readonly kind: "app"; readonly href: AppHref }
  | { readonly kind: "external"; readonly href: HttpUrl }
  | { readonly kind: "inert" };

const EXTERNAL_URL = /^https?:\/\//i;

/**
 * Where a link href leads: `/` (but not `//`) is an in-app path the router handles, `http(s)` — any
 * scheme case — leaves the app, and anything else that arrives through a cast is inert: no
 * navigation on either platform. The one place an href string becomes a branded href.
 */
export function linkTarget(href: AppHref | HttpUrl): LinkTarget {
  const path = appHref(href);
  if (path !== undefined) {
    return { kind: "app", href: path };
  }
  if (EXTERNAL_URL.test(href)) {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the regex proved the http(s) scheme
    return { kind: "external", href: href as HttpUrl };
  }
  return { kind: "inert" };
}
