import { defineConfig } from "@playwright/test";

import gallery from "../playwright.config";

export default defineConfig(gallery, {
  testDir: "..",
  testMatch: ["gallery.spec.ts", "comparison.spec.ts"],
});
