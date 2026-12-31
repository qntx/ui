/**
 * Compiled-output contract: modules whose source defines a component or hook use the React
 * Compiler's memo cache, dist contains no Fast Refresh cache-reset blocks, "use client" appears
 * exactly on the web modules whose source needs it and nowhere in native, and compiler probes exist
 * for both runners.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

import { parseSync } from "oxc-parser";

import { definesComponentOrHook, needsUseClient } from "../packages/ui/scripts/client-directive.ts";
import { walkAst } from "./ast.ts";
import type { AstNode } from "./ast.ts";

function importedName(specifier: AstNode): string | undefined {
  const imported = specifier["imported"] as AstNode | undefined;
  return typeof imported?.name === "string"
    ? imported.name
    : typeof imported?.value === "string"
      ? imported.value
      : undefined;
}

/** Whether the chunk imports the compiler runtime's `c` and calls that local binding. */
export function hasCompilerMemoCache(source: string, filename = "chunk.js"): boolean {
  const { program, errors } = parseSync(filename, source);
  if (errors.length > 0) {
    throw new Error(`${filename}: ${errors[0]?.message ?? "could not parse chunk"}`);
  }
  const aliases = new Set<string>();
  for (const node of ((program as unknown as AstNode)["body"] as AstNode[] | undefined) ?? []) {
    if (node.type !== "ImportDeclaration") {
      continue;
    }
    const importedFrom = node["source"] as AstNode | undefined;
    if (importedFrom?.value !== "react/compiler-runtime") {
      continue;
    }
    for (const specifier of (node["specifiers"] as AstNode[] | undefined) ?? []) {
      if (specifier.type !== "ImportSpecifier" || importedName(specifier) !== "c") {
        continue;
      }
      const local = specifier["local"] as AstNode | undefined;
      if (typeof local?.name === "string") {
        aliases.add(local.name);
      }
    }
  }
  if (aliases.size === 0) {
    return false;
  }
  let calls = false;
  walkAst(program, (node) => {
    if (node.type !== "CallExpression") {
      return;
    }
    const callee = node["callee"] as AstNode | undefined;
    if (
      callee?.type === "Identifier" &&
      typeof callee.name === "string" &&
      aliases.has(callee.name)
    ) {
      calls = true;
    }
  });
  return calls;
}

/** Chunks manually verified to be compiled while legitimately carrying no memo-cache call. */
export const compilerCacheAllowlist: Readonly<Record<string, string>> = {
  "dist/native/components/top-bar-scroll.js":
    "compiler emits no events for this use-only context hook: it returns undefined or the three TopBarScrollContext fields without JSX or a recognised stateful hook",
  "dist/native/emoji/emoji-picker-context.js":
    "compiler emits no events for this use-only context hook: returns the EmojiPickerContext value unchanged",
  "dist/native/emoji/use-emoji-assets.js":
    "compiler emits no events for this use-only context hook: returns the EmojiAssetsContext value unchanged",
  "dist/native/hooks/token-color.native.js":
    "compiled with zero memo slots: returns the resolved colour scalar directly or throws",
  "dist/native/hooks/use-breakpoint.native.js":
    "compiled with zero memo slots: returns the selected breakpoint string directly",
  "dist/native/hooks/use-reduced-motion.native.js":
    "compiled with zero memo slots: forwards the nested reduced-motion hook result unchanged",
  "dist/native/hooks/use-system-dark.native.js":
    "compiled with zero memo slots: returns the colour-scheme equality boolean directly",
  "dist/native/hooks/use-top-inset.native.js":
    "compiled with zero memo slots: returns the safe-area inset top scalar directly",
  "dist/native/media/item-visibility.js":
    "compiler emits no events for this use-only context hook: returns the ItemVisibilityContext value unchanged",
  "dist/native/platform/floating-tab-bar-inset.native.js":
    "compiler emits no events for this use-only context hook: computes one scalar inset from context values with no JSX or recognised stateful hook",
  "dist/native/primitives/blur-target-context.js":
    "compiler emits no events for these use-only context hooks: they return context values, or the registry target property, unchanged",
  "dist/native/primitives/edge-fade.native.js":
    "compiler bails out: (BuildHIR::lowerExpression) Expected Identifier, got ConditionalExpression key in ObjectExpression at the computed right/left style key",
  "dist/native/primitives/hover-card.native.js":
    "returns its trigger prop unchanged; nothing to memoize",
  "dist/native/primitives/link-nav.native.js":
    "inert native stub: reads no reactive input and returns the fixed inert target plus no-op click handler",
  "dist/native/primitives/scoped-theme-portal.native.js":
    "returns its children prop unchanged; nothing to memoize",
  "dist/native/primitives/screen-focus.js":
    "compiler emits no events for this use-only context hook: returns ScreenFocusContext unchanged",
  "dist/native/primitives/screen-settled.js":
    "compiler emits no events for this use-only context hook: returns ScreenSettledContext unchanged",
  "dist/native/primitives/scroll-view.native.js":
    "compiler bails out: Immutability diagnostic `This value cannot be modified` at the useLayoutEffect assignment to sheetScrollable.current",
  "dist/native/primitives/still-frame.native.js":
    "inert native stub: reads no reactive input and returns fixed binder callbacks plus the zero frame shape",
  "dist/native/primitives/text-ancestor.js":
    "compiler emits no events for this use-only context hook: returns TextAncestorContext unchanged",
  "dist/native/primitives/tooltip.native.js":
    "returns its children prop unchanged; nothing to memoize",
  "dist/native/primitives/video.native.js":
    "compiler bails out: (BuildHIR::lowerExpression) Handle ??= operators in AssignmentExpression at pendingReleaseRef.current ??= setTimeout(...)",
  "dist/native/provider/ui-hooks.js":
    "compiler emits no events for these use-only context hooks: each returns one UiContext property directly",
  "dist/native/scroll/scroll-drag.js":
    "compiler emits no events for this use-only context hook: returns ScrollDragContext unchanged",
  "dist/web/components/top-bar-scroll.mjs":
    "compiler emits no events for this use-only context hook: it returns undefined or the three TopBarScrollContext fields without JSX or a recognised stateful hook",
  "dist/web/emoji/emoji-picker-context.mjs":
    "compiler emits no events for this use-only context hook: returns the EmojiPickerContext value unchanged",
  "dist/web/emoji/use-emoji-assets.mjs":
    "compiler emits no events for this use-only context hook: returns the EmojiAssetsContext value unchanged",
  "dist/web/gestures/shell-gesture-blocker.web.mjs":
    "web stub returns its children prop unchanged; nothing to memoize",
  "dist/web/gestures/use-shell-gesture-blocker.web.mjs":
    "web stub returns constant undefined; nothing to memoize",
  "dist/web/hooks/token-color.web.mjs":
    "native-only stub always throws before reading any reactive input; nothing to memoize",
  "dist/web/hooks/use-breakpoint.web.mjs":
    "compiled with zero memo slots: hook is a single useSyncExternalStore call returning the breakpoint string",
  "dist/web/hooks/use-reduced-motion.web.mjs":
    "compiled with zero memo slots: hook is a single useSyncExternalStore call returning the media-query boolean",
  "dist/web/hooks/use-reduced-transparency.web.mjs":
    "compiled with zero memo slots: hook is a single useSyncExternalStore call returning the media-query boolean",
  "dist/web/hooks/use-screen-reader-enabled.web.mjs":
    "native-only stub always throws before reading any reactive input; nothing to memoize",
  "dist/web/hooks/use-top-inset.web.mjs": "web stub returns constant 0; nothing to memoize",
  "dist/web/hooks/use-viewport.web.mjs":
    "compiled with zero memo slots: hook is a single useSyncExternalStore call returning the externally cached viewport object",
  "dist/web/media/item-visibility.mjs":
    "compiler emits no events for this use-only context hook: returns the ItemVisibilityContext value unchanged",
  "dist/web/platform/floating-tab-bar-inset.web.mjs":
    "compiler emits no events for this use-only context hook: computes one scalar inset from context values with no JSX or recognised stateful hook",
  "dist/web/primitives/blur-target-context.mjs":
    "compiler emits no events for these use-only context hooks: they return context values, or the registry target property, unchanged",
  "dist/web/primitives/blur-target.web.mjs":
    "web stubs return their children props unchanged; nothing to memoize",
  "dist/web/primitives/screen-focus.mjs":
    "compiler emits no events for this use-only context hook: returns ScreenFocusContext unchanged",
  "dist/web/primitives/screen-settled.mjs":
    "compiler emits no events for this use-only context hook: returns ScreenSettledContext unchanged",
  "dist/web/primitives/text-ancestor.mjs":
    "compiler emits no events for this use-only context hook: returns TextAncestorContext unchanged",
  "dist/web/primitives/video.web.mjs":
    "compiler bails out: (BuildHIR::lowerExpression) Handle ThisExpression expressions at this inside the playback target play method",
  "dist/web/provider/ui-hooks.mjs":
    "compiler emits no events for these use-only context hooks: each returns one UiContext property directly",
};

const ROOT_BARRELS = new Set(["dist/web/index.mjs", "dist/native/index.js"]);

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

function checkAllowlist(
  ui: string,
  allowlist: Readonly<Record<string, string>>,
  errors: string[],
): void {
  for (const [path, reason] of Object.entries(allowlist)) {
    if (reason.trim() === "") {
      errors.push(`${path}: compiler-cache allowlist entry must state a reason`);
      continue;
    }
    const file = join(ui, path);
    if (!existsSync(file)) {
      errors.push(`${path}: stale compiler-cache allowlist entry names a missing file`);
      continue;
    }
    if (hasCompilerMemoCache(readFileSync(file, "utf8"), file)) {
      errors.push(`${path}: stale compiler-cache allowlist entry now has a memo-cache call`);
    }
  }
}

export function checkCompiledOutput(
  root: string,
  allowlist: Readonly<Record<string, string>> = compilerCacheAllowlist,
): string[] {
  const ui = join(root, "packages", "ui");
  const errors: string[] = [];
  const allDist = [...walkFiles(join(ui, "dist"), ".js"), ...walkFiles(join(ui, "dist"), ".mjs")];
  for (const file of allDist) {
    const code = readFileSync(file, "utf8");
    if (/\$\[\d+\]\s*!==\s*["'][0-9a-f]+["']/.test(code)) {
      errors.push(`${relative(ui, file)}: Fast Refresh cache-reset block in production output`);
    }
  }
  checkAllowlist(ui, allowlist, errors);
  for (const platform of ["web", "native"] as const) {
    const extension = platform === "web" ? ".mjs" : ".js";
    for (const file of walkFiles(join(ui, "dist", platform), extension)) {
      const distPath = relative(ui, file).split(sep).join("/");
      const sourcePath = sourceForDist(ui, file, platform);
      if (sourcePath === undefined) {
        continue;
      }
      const source = readFileSync(sourcePath, "utf8");
      const code = readFileSync(file, "utf8");
      const client = code.startsWith('"use client";') || code.startsWith("'use client';");
      if (ROOT_BARRELS.has(distPath) && client) {
        errors.push(`${distPath}: root barrel must not start with "use client"`);
      }
      if (
        definesComponentOrHook(source, sourcePath) &&
        !ROOT_BARRELS.has(distPath) &&
        !(distPath in allowlist) &&
        !hasCompilerMemoCache(code, file)
      ) {
        errors.push(`${distPath}: component/hook source compiled without a memo-cache call`);
      }
      const expected = needsUseClient(source, sourcePath);
      if (platform === "web" && client !== expected) {
        errors.push(
          `${distPath}: "use client" ${client ? "present" : "absent"}, expected ${expected ? "present" : "absent"}`,
        );
      }
      if (platform === "native" && client) {
        errors.push(`${distPath}: native output must not have "use client"`);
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
