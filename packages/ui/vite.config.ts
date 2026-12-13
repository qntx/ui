import { join } from "node:path";

import { coverageConfigDefaults, defineConfig } from "vite-plus";
import type { UserConfig } from "vite-plus";

import { TEST_TIMEOUT_MS, testWorkers } from "./jest/test-budget.cjs";
import { reExportBarrels } from "./test-support/barrels";
import { testBabel } from "./test-support/vitest-babel";

const ROOT = import.meta.dirname;
const workers = testWorkers();

const config: UserConfig = defineConfig({
  plugins: [testBabel()],
  resolve: {
    extensions: [".web.tsx", ".web.ts", ".tsx", ".ts", ".mts", ".mjs", ".jsx", ".js", ".json"],
  },
  pack: {
    entry: { index: "src/index.ts" },
    platform: "neutral",
    fixedExtension: true,
    dts: { generator: "tsgo" },
  },
  test: {
    environment: "happy-dom",
    testTimeout: TEST_TIMEOUT_MS,
    hookTimeout: TEST_TIMEOUT_MS,
    ...(workers === undefined ? {} : { maxWorkers: workers }),
    fsModuleCachePath: join(ROOT, "node_modules/.vitest-cache"),
    unstubGlobals: true,
    setupFiles: [join(ROOT, "test-support/setup.ts"), join(ROOT, "test-support/dom.setup.ts")],
    environmentOptions: {
      happyDOM: { settings: { handleDisabledFileLoadingAsSuccess: true } },
    },
    include: ["src/**/*.test.{ts,tsx}"],
    exclude: ["**/*.native.test.tsx"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary"],
      include: ["src/**"],
      exclude: [
        ...coverageConfigDefaults.exclude,
        "**/*.native.*",
        "**/*.ios.*",
        "**/*.android.*",
        "**/*.gen.*",
        "**/generated/**",
        "**/*.specimen.tsx",
        "src/gallery/fixtures/**",
        ...reExportBarrels(join(ROOT, "src"), ROOT),
      ],
      thresholds: { lines: 80, branches: 70 },
    },
  },
});

export default config;
