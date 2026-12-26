import { defineConfig } from "@playwright/test";

import visual from "./playwright.config";

export default defineConfig(visual, {
  projects: [{ name: "comparison", testMatch: "comparison.spec.ts" }],
});
