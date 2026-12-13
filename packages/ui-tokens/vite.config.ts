import { defineConfig } from "vite-plus";
import type { UserConfig } from "vite-plus";

const config: UserConfig = defineConfig({
  pack: {
    entry: { index: "src/index.ts" },
    platform: "neutral",
    fixedExtension: true,
    dts: { generator: "tsgo" },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    passWithNoTests: true,
  },
});

export default config;
