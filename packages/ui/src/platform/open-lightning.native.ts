import { Linking } from "react-native";

import type { OpenLightning } from "./open-lightning.types";

/** Whether `uri` is a `lightning:` URI (any scheme case) with no whitespace or control characters. */
function isLightningUri(uri: string): boolean {
  // oxlint-disable-next-line eslint/no-control-regex -- rejecting control characters is the point
  return /^lightning:[^\s\u0000-\u001F\u007F]+$/i.test(uri);
}

export const openLightning: OpenLightning = (uri) => {
  if (!isLightningUri(uri)) {
    return;
  }
  void Linking.openURL(uri);
};
