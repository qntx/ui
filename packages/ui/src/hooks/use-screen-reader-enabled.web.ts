import type { ScreenReaderEnabled } from "./use-screen-reader-enabled.types";

/** Native-only helper — the web leaves assistive behavior to the browser's accessibility tree. */
export const useScreenReaderEnabled: ScreenReaderEnabled = () => {
  throw new Error("useScreenReaderEnabled is native-only");
};
