import { defineConfig } from "vite-plus";
import type { UserConfig } from "vite-plus";

const config: UserConfig = defineConfig({
  run: {
    tasks: {
      build: { command: "vp pack" },
      typecheck: { command: "tsc --noEmit" },
      test: { command: "vp test --coverage" },
    },
  },
  pack: {
    entry: { index: "src/index.ts", build: "src/build.ts" },
    tsconfig: "tsconfig.src.json",
    platform: "neutral",
    fixedExtension: true,
    deps: {
      // The generator's colour maths is bundled into `build` so the package has no runtime
      // dependency; the runtime entry imports nothing.
      alwaysBundle: ["culori"],
      onlyBundle: ["culori"],
    },
    copy: [
      { from: "generated/tailwind.css", to: "dist" },
      { from: "generated/uniwind.css", to: "dist" },
    ],
    dts: { generator: "tsgo" },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "text-summary"],
      include: ["src/**/*.ts"],
      exclude: ["src/index.ts", "src/build.ts", "src/schema.ts"],
      thresholds: { lines: 80, branches: 70 },
    },
  },
});

export default config;
