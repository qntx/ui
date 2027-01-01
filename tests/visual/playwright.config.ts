import { defineConfig } from "@playwright/test";

import { GALLERY_PORT } from "../../tools/ports.ts";
import { PIXEL_THRESHOLD } from "./threshold.ts";

// Baselines render only in the pinned Playwright image started by tests/visual/run.ts — never in
// whatever browser happens to be installed on the host.
const wsEndpoint = process.env["PW_TEST_CONNECT_WS_ENDPOINT"];
if (wsEndpoint === undefined) {
  throw new Error(
    "PW_TEST_CONNECT_WS_ENDPOINT is not set — run via `bun run test:visual`, which starts the pinned run-server container",
  );
}

export default defineConfig({
  testDir: "./",
  // Baselines render in one fixed image only, so the names carry no platform suffix.
  snapshotPathTemplate: "{testDir}/__screenshots__/{testFilePath}/{arg}{ext}",
  expect: {
    toHaveScreenshot: {
      threshold: PIXEL_THRESHOLD,
      maxDiffPixels: 0,
      animations: "disabled",
      caret: "hide",
    },
  },
  use: {
    browserName: "chromium",
    baseURL: `http://127.0.0.1:${GALLERY_PORT}`,
    timezoneId: "UTC",
    locale: "en-US",
    deviceScaleFactor: 1,
    connectOptions: { wsEndpoint, exposeNetwork: "<loopback>" },
  },
  workers: 4,
  projects: [
    {
      name: "gallery",
      testMatch: "gallery.spec.ts",
    },
    {
      name: "emoji-chromium",
      testMatch: "emoji.spec.ts",
      use: { browserName: "chromium" },
    },
    {
      name: "emoji-webkit",
      testMatch: "emoji.spec.ts",
      use: { browserName: "webkit" },
    },
  ],
});
