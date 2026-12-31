import { readdirSync, statSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { join, relative } from "node:path";

import babel from "@rolldown/plugin-babel";
import { reactCompilerPreset } from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { coverageConfigDefaults, defineConfig } from "vite-plus";
import type { UserConfig } from "vite-plus";
import type { PackUserConfig } from "vite-plus/pack";

import { TEST_TIMEOUT_MS, testWorkers } from "./jest/test-budget.cjs";
import { needsUseClient } from "./scripts/client-directive";
import { reExportBarrels } from "./test-support/barrels";
import { testBabel } from "./test-support/vitest-babel";

const ROOT = import.meta.dirname;
const workers = testWorkers();

function compiledOutputContract(includeUseClient: boolean): Plugin {
  const clientModules = new Set<string>();
  return {
    name: "qntx-use-client",
    transform(code, id) {
      if (!id.startsWith(join(ROOT, "src")) || !/\.tsx?$/.test(id)) {
        return null;
      }
      if (includeUseClient && needsUseClient(code, id)) {
        clientModules.add(id);
      }
      return null;
    },
    renderChunk(code, chunk) {
      if (/\.d\.(?:mts|ts)$/.test(chunk.fileName)) {
        const stripped = code.replace(/^"use client";\n/, "");
        return stripped === code ? null : { code: stripped, map: null };
      }
      if (chunk.facadeModuleId === null) {
        return null;
      }
      let prefix = "";
      if (clientModules.has(chunk.facadeModuleId)) {
        prefix += `"use client";\n`;
      }
      return prefix === "" ? null : { code: `${prefix}${code}`, map: null };
    },
  };
}

async function compiler() {
  return babel({
    presets: [
      reactCompilerPreset({
        target: "19",
        environment: { enableResetCacheOnSourceFileChanges: false },
      }),
    ],
  });
}

function sourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      files.push(...sourceFiles(path));
    } else {
      files.push(path);
    }
  }
  return files;
}

function nativeEntries(): Record<string, string> {
  const src = join(ROOT, "src");
  const entries: Record<string, string> = {};
  for (const file of sourceFiles(src)) {
    if (!/\.tsx?$/.test(file) || file.endsWith(".d.ts") || /\.web\.tsx?$/.test(file)) {
      continue;
    }
    if (
      /\.test\.tsx?$/.test(file) ||
      file.endsWith(".specimen.tsx") ||
      file.endsWith(".types.ts")
    ) {
      continue;
    }
    if (file.includes(join("src", "gallery")) || file.includes(join("src", "testing"))) {
      continue;
    }
    const key = relative(src, file).replace(/\.tsx?$/, "");
    entries[key] = relative(ROOT, file);
  }
  return entries;
}

function testingEntries(): Record<string, string> {
  const dir = join(ROOT, "testing");
  const entries: Record<string, string> = {};
  for (const name of readdirSync(dir)) {
    if (!/\.tsx?$/.test(name)) {
      continue;
    }
    entries[name.replace(/\.tsx?$/, "")] = join("testing", name);
  }
  return entries;
}

const pack: PackUserConfig[] = [
  {
    entry: {
      index: "src/index.ts",
      "emoji/index": "src/emoji/index.ts",
      "emoji/picker": "src/emoji/picker.ts",
    },
    platform: "neutral",
    tsconfig: "tsconfig.web.json",
    fixedExtension: true,
    unbundle: true,
    inputOptions: {
      resolve: {
        extensions: [".web.tsx", ".web.ts", ".tsx", ".ts"],
      },
    },
    outDir: "dist/web",
    copy: [{ from: "css/web.css", to: "dist" }],
    deps: { neverBundle: true },
    dts: { generator: "tsgo", tsconfig: "tsconfig.web.json" },
    plugins: [compiler(), compiledOutputContract(true)],
  },
  {
    entry: nativeEntries(),
    platform: "neutral",
    tsconfig: "tsconfig.ios.json",
    unbundle: true,
    inputOptions: {
      resolve: {
        extensions: [
          ".ios.tsx",
          ".ios.ts",
          ".android.tsx",
          ".android.ts",
          ".native.tsx",
          ".native.ts",
          ".tsx",
          ".ts",
        ],
      },
    },
    outDir: "dist/native",
    hooks: {
      "build:done": async () => {
        const { core, emitUniwindCss } = await import("@qntx/ui-tokens/build");
        await writeFile(
          join(ROOT, "dist", "native.css"),
          `${emitUniwindCss(core)}@source "./native";\n`,
        );
      },
    },
    outExtensions: () => ({ js: ".js" }),
    deps: { neverBundle: [/^[^./]/, /^\./] },
    dts: false,
    plugins: [compiler(), compiledOutputContract(false)],
  },
  {
    entry: {
      index: "src/index.ts",
      "components/button": "src/components/button.tsx",
      "emoji/index": "src/emoji/index.ts",
      "emoji/picker": "src/emoji/picker.ts",
    },
    platform: "neutral",
    tsconfig: "tsconfig.ios.json",
    outDir: "dist/native",
    clean: false,
    inputOptions: {
      resolve: {
        extensions: [".ios.tsx", ".ios.ts", ".native.tsx", ".native.ts", ".tsx", ".ts"],
      },
    },
    deps: { neverBundle: true },
    outExtensions: () => ({ js: ".js", dts: ".d.ts" }),
    dts: { generator: "tsgo", tsconfig: "tsconfig.ios.json", dtsOnly: true },
  },
  {
    entry: { gallery: "src/gallery/index.ts" },
    platform: "neutral",
    tsconfig: "tsconfig.web.json",
    fixedExtension: true,
    outDir: "dist",
    clean: false,
    inputOptions: {
      resolve: {
        extensions: [".web.tsx", ".web.ts", ".tsx", ".ts"],
      },
    },
    deps: { neverBundle: true },
    dts: { generator: "tsgo", tsconfig: "tsconfig.web.json" },
    plugins: [compiler()],
  },
  {
    entry: testingEntries(),
    platform: "neutral",
    tsconfig: "tsconfig.ios.json",
    outDir: "dist/testing",
    clean: false,
    inputOptions: {
      resolve: {
        extensions: [".native.tsx", ".native.ts", ".tsx", ".ts"],
      },
    },
    deps: { neverBundle: true },
    outExtensions: () => ({ js: ".js", dts: ".d.ts" }),
    dts: { generator: "tsgo", tsconfig: "tsconfig.ios.json" },
    hooks: {
      "build:done": async () => {
        await Promise.all([
          writeFile(
            join(ROOT, "dist/testing/toast.js"),
            'export { getToasts } from "../native/primitives/toast.native.js";\n',
          ),
          writeFile(
            join(ROOT, "dist/testing/toast.d.ts"),
            'import type { ToastEntry } from "../native/index.js";\n\nexport declare function getToasts(): ToastEntry[];\nexport type { ToastEntry };\n',
          ),
        ]);
      },
    },
    plugins: [compiler()],
  },
];

const config: UserConfig = defineConfig({
  run: {
    tasks: {
      typecheck: {
        command:
          "tsc --noEmit -p tsconfig.web.json && tsc --noEmit -p tsconfig.ios.json && tsc --noEmit -p tsconfig.android.json && tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.node.json && tsc --noEmit -p conformance",
        dependsOn: [{ task: "build", from: "dependencies" }],
      },
    },
  },
  plugins: [testBabel()],
  resolve: {
    extensions: [".web.tsx", ".web.ts", ".tsx", ".ts", ".mts", ".mjs", ".jsx", ".js", ".json"],
  },
  pack,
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
    include: ["src/**/*.test.{ts,tsx}", "conformance/*.web.test.tsx"],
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
