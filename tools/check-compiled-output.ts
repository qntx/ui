/**
 * Compiled-output contract: modules whose source defines a component or hook carry the React
 * Compiler runtime, dist contains no Fast Refresh cache-reset blocks, "use client" appears exactly
 * on the web modules whose source needs it and nowhere in native, and compiler probes exist for
 * both runners.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join, relative, sep } from "node:path";

import { definesComponentOrHook, needsUseClient } from "../packages/ui/scripts/client-directive.ts";

function* walkFiles(dir: string, extension: string): Generator<string> {
  if (!existsSync(dir)) {
    return;
  }
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      yield* walkFiles(path, extension);
    } else if (entry.endsWith(extension)) {
      yield path;
    }
  }
}

function sourceForDist(
  ui: string,
  distFile: string,
  platform: "web" | "native",
): string | undefined {
  const distRoot = join(ui, "dist", platform);
  const rel = relative(distRoot, distFile).split(sep).join("/");
  const without = rel.replace(platform === "web" ? /\.mjs$/ : /\.js$/, "");
  const stem = join(ui, "src", without);
  const suffixes =
    without.endsWith(".web") || /\.(?:native|ios|android)$/.test(without)
      ? [".tsx", ".ts"]
      : [
          ".tsx",
          ".ts",
          ".web.tsx",
          ".web.ts",
          ".native.tsx",
          ".native.ts",
          ".ios.tsx",
          ".ios.ts",
          ".android.tsx",
          ".android.ts",
        ];
  for (const suffix of suffixes) {
    const candidate = `${stem}${suffix}`;
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return undefined;
}

export function checkCompiledOutput(root: string): string[] {
  const ui = join(root, "packages", "ui");
  const errors: string[] = [];
  const allDist = [...walkFiles(join(ui, "dist"), ".js"), ...walkFiles(join(ui, "dist"), ".mjs")];
  for (const file of allDist) {
    const code = readFileSync(file, "utf8");
    if (/\$\[\d+\]\s*!==\s*["'][0-9a-f]+["']/.test(code)) {
      errors.push(`${relative(ui, file)}: Fast Refresh cache-reset block in production output`);
    }
  }
  for (const platform of ["web", "native"] as const) {
    const extension = platform === "web" ? ".mjs" : ".js";
    for (const file of walkFiles(join(ui, "dist", platform), extension)) {
      if (basename(file) === `index${extension}`) {
        continue;
      }
      const sourcePath = sourceForDist(ui, file, platform);
      if (sourcePath === undefined) {
        continue;
      }
      const source = readFileSync(sourcePath, "utf8");
      const code = readFileSync(file, "utf8");
      if (definesComponentOrHook(source, sourcePath) && !code.includes("react/compiler-runtime")) {
        errors.push(
          `${relative(ui, file)}: component/hook source compiled without react/compiler-runtime`,
        );
      }
      const client = code.startsWith('"use client";') || code.startsWith("'use client';");
      const expected = needsUseClient(source, sourcePath);
      if (platform === "web" && client !== expected) {
        errors.push(
          `${relative(ui, file)}: "use client" ${client ? "present" : "absent"}, expected ${expected ? "present" : "absent"}`,
        );
      }
      if (platform === "native" && client) {
        errors.push(`${relative(ui, file)}: native output must not have "use client"`);
      }
    }
  }
  for (const probe of ["src/compiler-probe.test.tsx", "src/compiler-probe.native.test.tsx"]) {
    if (!existsSync(join(ui, probe))) {
      errors.push(`${probe}: compiler probe is missing`);
    }
  }
  return errors;
}

if (import.meta.main) {
  const errors = checkCompiledOutput(join(import.meta.dirname, ".."));
  for (const error of errors) {
    console.error(error);
  }
  if (errors.length > 0) {
    process.exit(1);
  }
  console.log("compiled output check passed");
}
