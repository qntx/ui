import { readdirSync, statSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { join, relative } from "node:path";

import babel from "@rolldown/plugin-babel";
import { reactCompilerPreset } from "@vitejs/plugin-react";
import { parseSync } from "oxc-parser";
import type { Plugin } from "vite";
import { coverageConfigDefaults, defineConfig } from "vite-plus";
import type { UserConfig } from "vite-plus";
import type { PackUserConfig } from "vite-plus/pack";

import { TEST_TIMEOUT_MS, testWorkers } from "./jest/test-budget.cjs";
import { reExportBarrels } from "./test-support/barrels";
import { testBabel } from "./test-support/vitest-babel";

const ROOT = import.meta.dirname;
const workers = testWorkers();

type AstNode = {
  type?: string;
  name?: unknown;
  [key: string]: unknown;
};

const isAstNode = (value: unknown): value is AstNode =>
  typeof value === "object" && value !== null && "type" in value && typeof value.type === "string";
const childNode = (value: unknown): AstNode | undefined => (isAstNode(value) ? value : undefined);
const childNodes = (value: unknown): AstNode[] | undefined =>
  Array.isArray(value) ? value.filter(isAstNode) : undefined;

const walk = (node: unknown, visit: (node: AstNode) => void): void => {
  if (Array.isArray(node)) {
    for (const child of node) {
      walk(child, visit);
    }
    return;
  }
  if (typeof node !== "object" || node === null) {
    return;
  }
  if (!isAstNode(node)) {
    return;
  }
  visit(node);
  for (const value of Object.values(node)) {
    walk(value, visit);
  }
};

const isHookName = (name: string): boolean => name === "use" || /^use[A-Z]/.test(name);
const isComponentName = (name: string): boolean => /^(?=.*[a-z])[A-Z][A-Za-z0-9]*$/.test(name);

function exportedValueName(node: AstNode): string | undefined {
  const declaration = childNode(node["declaration"]);
  if (declaration?.type === "FunctionDeclaration" || declaration?.type === "ClassDeclaration") {
    const id = childNode(declaration["id"]);
    return typeof id?.name === "string" ? id.name : undefined;
  }
  if (declaration?.type === "VariableDeclaration") {
    const declarations = childNodes(declaration["declarations"]);
    const [first] = declarations ?? [];
    const id = childNode(first?.["id"]);
    if (
      (declarations ?? []).length === 1 &&
      id?.type === "Identifier" &&
      typeof id.name === "string"
    ) {
      return id.name;
    }
  }
  return undefined;
}

function needsUseClient(source: string, filename: string): boolean {
  if (filename.endsWith(join("src", "index.ts"))) {
    return false;
  }
  const { program } = parseSync(filename, source);
  let needed = false;
  walk(program, (node) => {
    if (needed) {
      return;
    }
    if (node.type === "CallExpression") {
      const callee = childNode(node["callee"]);
      if (
        callee?.type === "Identifier" &&
        typeof callee.name === "string" &&
        (callee.name === "createContext" || isHookName(callee.name))
      ) {
        needed = true;
        return;
      }
      if (callee?.type === "MemberExpression") {
        const property = childNode(callee["property"]);
        if (property?.type === "Identifier" && property.name === "createContext") {
          needed = true;
          return;
        }
      }
    }
    if (node.type === "ExportNamedDeclaration") {
      const name = exportedValueName(node);
      if (name !== undefined && isComponentName(name)) {
        needed = true;
        return;
      }
      for (const specifier of childNodes(node["specifiers"]) ?? []) {
        const local = childNode(specifier["local"]);
        if (
          local?.type === "Identifier" &&
          typeof local.name === "string" &&
          isComponentName(local.name)
        ) {
          needed = true;
          return;
        }
      }
    }
    if (node.type === "ExportDefaultDeclaration") {
      const declaration = childNode(node["declaration"]);
      const id = childNode(declaration?.["id"]);
      if (typeof id?.name === "string" && isComponentName(id.name)) {
        needed = true;
      }
    }
  });
  return needed;
}

function definesComponentOrHook(source: string, filename: string): boolean {
  const { program } = parseSync(filename, source);
  let found = false;
  walk(program, (node) => {
    if (found) {
      return;
    }
    if (node.type === "FunctionDeclaration") {
      const id = childNode(node["id"]);
      if (typeof id?.name === "string" && (isComponentName(id.name) || /^use[A-Z]/.test(id.name))) {
        found = true;
      }
    } else if (node.type === "VariableDeclarator") {
      const id = childNode(node["id"]);
      const init = childNode(node["init"]);
      if (
        typeof id?.name === "string" &&
        (isComponentName(id.name) || /^use[A-Z]/.test(id.name)) &&
        (init?.type === "ArrowFunctionExpression" || init?.type === "FunctionExpression")
      ) {
        found = true;
      }
    }
  });
  return found;
}

function compiledOutputContract(includeUseClient: boolean): Plugin {
  const clientModules = new Set<string>();
  const componentModules = new Set<string>();
  return {
    name: "qntx-use-client",
    transform(code, id) {
      if (!id.startsWith(join(ROOT, "src")) || !/\.tsx?$/.test(id)) {
        return null;
      }
      if (includeUseClient && needsUseClient(code, id)) {
        clientModules.add(id);
      }
      if (definesComponentOrHook(code, id)) {
        componentModules.add(id);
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
      // The output contract uses the runtime import as the uniform compilation marker even
      // when the compiler legitimately emits no memo cache for a trivial component or hook.
      if (componentModules.has(chunk.facadeModuleId) && !code.includes("react/compiler-runtime")) {
        prefix += `import "react/compiler-runtime";\n`;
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
    entry: { index: "src/index.ts" },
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
    entry: { index: "src/index.ts" },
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
    dts: { generator: "tsgo", tsconfig: "tsconfig.ios.json", emitDtsOnly: true },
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
    plugins: [compiler()],
  },
];

const config: UserConfig = defineConfig({
  run: {
    tasks: {
      build: {
        command: "vp pack",
        dependsOn: [{ task: "build", from: "dependencies" }],
      },
      typecheck: {
        command:
          "tsc --noEmit -p tsconfig.web.json && tsc --noEmit -p tsconfig.ios.json && tsc --noEmit -p tsconfig.android.json && tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.node.json",
        dependsOn: [{ task: "build", from: "dependencies" }],
      },
      test: {
        command: "vp test --coverage && jest --coverage",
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
