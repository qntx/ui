import { linkTarget } from "../primitives/link-target";
import type { OpenExternalUrl } from "./open-external-url.types";

export const openExternalUrl: OpenExternalUrl = (href) => {
  // A non-http(s) href — e.g. `javascript:` forced through a cast — must never reach the
  // browser, so the call is a no-op.
  if (linkTarget(href).kind !== "external") {
    return;
  }
  globalThis.open(href, "_blank", "noopener,noreferrer");
};
