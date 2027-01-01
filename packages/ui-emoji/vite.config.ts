import { defineConfig } from "vite-plus";
import type { UserConfig } from "vite-plus";
import type { PackUserConfig } from "vite-plus/pack";

const entries = { index: "src/index.ts", catalog: "src/catalog.ts" };

const pack: PackUserConfig[] = [
  {
    entry: entries,
    platform: "neutral",
    tsconfig: "tsconfig.web.json",
    fixedExtension: true,
    unbundle: true,
    inputOptions: {
      resolve: {
        extensions: [".web.ts", ".ts", ".json"],
      },
    },
    outDir: "dist/web",
    copy: [
      { from: "assets/160/*.webp", to: "dist/assets/160", flatten: true },
      { from: "data/manifest.json", to: "dist", flatten: true },
    ],
    deps: { neverBundle: true },
    dts: { generator: "tsgo", tsconfig: "tsconfig.web.json" },
  },
  {
    entry: entries,
    platform: "neutral",
    tsconfig: "tsconfig.native.json",
    unbundle: true,
    inputOptions: {
      resolve: {
        extensions: [".ios.ts", ".android.ts", ".native.ts", ".ts", ".json"],
      },
    },
    outDir: "dist/native",
    outExtensions: () => ({ js: ".js" }),
    deps: { neverBundle: [/\.webp$/] },
    dts: false,
  },
  {
    entry: entries,
    platform: "neutral",
    tsconfig: "tsconfig.native.json",
    outDir: "dist/native",
    clean: false,
    inputOptions: {
      resolve: {
        extensions: [".ios.ts", ".android.ts", ".native.ts", ".ts", ".json"],
      },
    },
    deps: { neverBundle: true },
    outExtensions: () => ({ js: ".js", dts: ".d.ts" }),
    dts: { generator: "tsgo", tsconfig: "tsconfig.native.json", dtsOnly: true },
  },
];

const config: UserConfig = defineConfig({
  run: {
    tasks: {
      typecheck: {
        command:
          "tsc --noEmit -p tsconfig.web.json && tsc --noEmit -p tsconfig.native.json && tsc --noEmit -p tsconfig.node.json",
      },
    },
  },
  resolve: {
    extensions: [".web.ts", ".ts", ".mts", ".mjs", ".jsx", ".js", ".json"],
  },
  pack,
  test: {
    include: ["src/**/*.test.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "text-summary"],
      include: ["src/**/*.ts"],
      exclude: ["src/**/*.gen.ts", "src/index.ts", "src/webp.d.ts"],
      thresholds: { lines: 80, branches: 70 },
    },
  },
});

export default config;
