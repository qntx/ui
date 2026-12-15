import { openBrowserAsync } from "expo-web-browser";

import { linkTarget } from "../primitives/link-target";
import type { OpenExternalUrl } from "./open-external-url.types";

export const openExternalUrl: OpenExternalUrl = (href) => {
  if (linkTarget(href).kind !== "external") {
    return;
  }
  void openBrowserAsync(href);
};
