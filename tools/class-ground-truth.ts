/** Compile every class against the real Tailwind and Uniwind design systems. */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";

import { classPolicy, core, emitUniwindCss } from "../packages/ui-tokens/src/build";

type Compiler = {
  sources: Array<{ base: string; pattern: string; negated: boolean }>;
};
type Compile = (
  css: string,
  options: { base: string; onDependency?: (path: string) => void },
) => Promise<Compiler>;
type LoadDesignSystem = (
  css: string,
  options: { base: string },
) => Promise<{ candidatesToCss: (classes: string[]) => Array<string | null | undefined> }>;

const requireUi = createRequire(join(import.meta.dirname, "..", "packages", "ui", "package.json"));
const tailwind = requireUi("@tailwindcss/node") as {
  compile: Compile;
  __unstable__loadDesignSystem: LoadDesignSystem;
};
const { compile, __unstable__loadDesignSystem } = tailwind;

const policy = classPolicy(core);
const {
  builtinColorNames,
  colorUtilityPrefixes,
  exactClasses,
  platformSuffixes,
  platformSuffixRe,
  semanticColorNames,
  textSizes,
} = policy;

export type ClassViolation = {
  file: string;
  line: number;
  col: number;
  className: string;
  reason: string;
};

export type ClassOccurrence = {
  file: string;
  line: number;
  col: number;
  className: string;
};

export type Platform = "web" | "native";

/** A platform stylesheet: a path under the scanned root, or inline CSS with a resolution base. */
export type PlatformEntry = { path: string } | { css: string; base: string };

export const PLATFORM_ENTRIES: Readonly<Record<Platform, PlatformEntry>> = {
  web: {
    css: `@import "tailwindcss";\n@import "./css/web.css";`,
    base: join(import.meta.dirname, "..", "packages", "ui"),
  },
  native: {
    css: `@import "tailwindcss";\n@import "uniwind";\n${emitUniwindCss(core)}@source "./native";`,
    base: join(import.meta.dirname, "..", "packages", "ui"),
  },
};

function entryCss(root: string, entry: PlatformEntry): { css: string; base: string; rel: string } {
  if ("css" in entry) {
    return { css: entry.css, base: entry.base, rel: "<fixture>" };
  }
  const abs = resolve(root, entry.path);
  return { css: readFileSync(abs, "utf8"), base: dirname(abs), rel: entry.path };
}

export function splitVariants(className: string): { variants: string[]; utility: string } {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const ch of className) {
    if (ch === "[") {
      depth++;
    } else if (ch === "]") {
      depth--;
    }
    if (ch === ":" && depth === 0) {
      parts.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  parts.push(current);
  const utility = parts.pop() ?? "";
  return { variants: parts, utility };
}

type DesignSystem = Awaited<ReturnType<typeof __unstable__loadDesignSystem>>;

const SUFFIX_PLATFORM = new Map<string, Platform>([
  ...platformSuffixes.web.map((s) => [s, "web"] as const),
  ...platformSuffixes.native.map((s) => [s, "native"] as const),
]);

/** The platforms a file ships on, from its name suffix or its app. */
export function filePlatforms(file: string): Set<Platform> {
  const suffix = platformSuffixRe.exec(file)?.[1];
  if (suffix !== undefined) {
    return new Set([SUFFIX_PLATFORM.get(suffix)!]);
  }
  if (file.startsWith("apps/web/")) {
    return new Set(["web"]);
  }
  if (file.startsWith("apps/mobile/")) {
    return new Set(["native"]);
  }
  return new Set(["web", "native"]);
}

export type UtilityFamily = "color" | "font-size" | "border-width";

const BORDER_WIDTH_ARG = /^border(?:-[lrtbxyse])?(?:-(?:\d+|hairline))?$/;

/**
 * The declaration family the class model assumes for a utility — shared by the policy's token
 * branches and the compiled-output check: `color` covers a semantic/builtin colour argument to
 * `bg-*`/`text-*`/`border-*`, `font-size` a `text-<size>` token (the `/n` line-height modifier
 * included), `border-width` the border shorthands.
 */
export function utilityFamily(utility: string): UtilityFamily | null {
  const normalized = utility.startsWith("-") ? utility.slice(1) : utility;
  if (BORDER_WIDTH_ARG.test(normalized)) {
    return "border-width";
  }
  for (const prefix of colorUtilityPrefixes) {
    const name = `${prefix}-`;
    if (!normalized.startsWith(name)) {
      continue;
    }
    const arg = normalized.slice(name.length).split("/")[0] ?? "";
    if (semanticColorNames.has(arg) || builtinColorNames.has(arg)) {
      return "color";
    }
    if (prefix === "text" && textSizes.has(arg)) {
      return "font-size";
    }
    return null;
  }
  return null;
}

const FAMILY_PROPS: Record<UtilityFamily, RegExp> = {
  color: /(^|-)color$|^fill$|^stroke$/,
  "font-size": /^font-size$|^line-height$/,
  "border-width": /^border(-[a-z]+)*-(?:width|style)$/,
};

/** Drops `@property` registration blocks so only real declarations remain. */
function stripAtProperty(css: string): string {
  let out = "";
  let i = 0;
  for (;;) {
    const idx = css.indexOf("@property", i);
    if (idx === -1) {
      return out + css.slice(i);
    }
    out += css.slice(i, idx);
    let depth = 0;
    let j = idx;
    while (j < css.length) {
      const ch = css[j];
      if (ch === "{") {
        depth++;
      } else if (ch === "}") {
        depth--;
        if (depth === 0) {
          j++;
          break;
        }
      }
      j++;
    }
    i = j;
  }
}

function declarations(css: string): Array<[string, string]> {
  const stripped = stripAtProperty(css);
  const props: Array<[string, string]> = [];
  for (const [line] of stripped.matchAll(/[a-zA-Z-][\w-]*\s*:\s*[^;{}]+;/g)) {
    if (!line.startsWith("--")) {
      const colon = line.indexOf(":");
      props.push([line.slice(0, colon).trim(), line.slice(colon + 1, -1).trim()]);
    }
  }
  return props;
}

/** Type roles may emit only their own Tailwind metadata and the code role's mono face. */
function typeMetadata(utility: string, prop: string, value: string): boolean {
  if (prop === "font-family") {
    return utility === "text-code" && value === "var(--font-mono)";
  }
  if (prop !== "font-weight" && prop !== "letter-spacing") {
    return false;
  }
  const variable = prop === "font-weight" ? "--tw-font-weight" : "--tw-tracking";
  return value === `var(${variable}, var(--${utility}--${prop}))`;
}

function referencedVars(css: string): string[] {
  const vars: string[] = [];
  for (const m of css.matchAll(/var\(\s*(--[\w-]+)/g)) {
    vars.push(m[1]!);
  }
  return vars;
}

export type PlatformData = {
  ds: DesignSystem;
  /** Custom properties our own stylesheets declare (Tailwind's default theme does not count). */
  declaredVars: Set<string>;
  /** Class selectors our own stylesheets carry — classes that exist without utility output. */
  markers: Set<string>;
};

export type Platforms = Record<Platform, PlatformData>;

function ownCssFiles(entry: string, deps: string[]): string[] {
  return [entry, ...deps].filter((f) => !f.includes("node_modules/tailwindcss/"));
}

/**
 * Class names that appear as selectors in our own CSS: comments are stripped and only rule preludes
 * (the text before `{`) count — a word inside a declaration value or comment is not one.
 */
function selectorMarkers(css: string): string[] {
  const stripped = css.replaceAll(/\/\*[\s\S]*?\*\//g, "");
  const names: string[] = [];
  for (const m of stripped.matchAll(/([^{};]+)\{/g)) {
    for (const c of m[1]!.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)) {
      names.push(c[1]!);
    }
  }
  return names;
}

async function loadPlatform(
  root: string,
  platform: Platform,
  entry: PlatformEntry,
): Promise<PlatformData> {
  const { css, base } = entryCss(root, entry);
  const deps: string[] = [];
  await compile(css, {
    base,
    onDependency: (p) => {
      deps.push(p);
    },
  });
  const declaredVars = new Set<string>();
  const markers = new Set<string>(platform === "web" ? ["group", "peer"] : []);
  const entryAbs = "css" in entry ? entry.base : resolve(root, entry.path);
  const ownTexts = ownCssFiles(entryAbs, deps).map((f) =>
    f === entryAbs && "css" in entry ? css : readFileSync(f, "utf8"),
  );
  for (const text of ownTexts) {
    for (const m of text.matchAll(/(--[\w-]+)\s*:/g)) {
      declaredVars.add(m[1]!);
    }
    for (const name of selectorMarkers(text)) {
      markers.add(name);
    }
  }
  const ds = await __unstable__loadDesignSystem(css, { base });
  return { ds, declaredVars, markers };
}

const exactOccurrence = (className: string): ClassOccurrence => ({
  file: "packages/ui-tokens/src/class-policy.ts",
  line: 1,
  col: 1,
  className,
});

/** Loads both platform design systems once and runs each entry's @source assertions. */
export async function loadPlatforms(
  root: string,
  entries: Readonly<Record<Platform, PlatformEntry>> = PLATFORM_ENTRIES,
): Promise<{ violations: ClassViolation[]; data: Platforms }> {
  const violations: ClassViolation[] = [];
  const [web, native] = await Promise.all([
    loadPlatform(root, "web", entries.web),
    loadPlatform(root, "native", entries.native),
  ]);
  return { violations, data: { web, native } };
}

/**
 * Compiles every verified class occurrence against the real Tailwind/Uniwind design systems: (a) a
 * class that emits no CSS on a platform it ships on is dead unless it is a marker class; (b)
 * emitted declarations of a token utility must stay inside the family the policy assumes; (c) every
 * var(--x) the output references must be declared by our own CSS, not Tailwind's default theme.
 */
export function checkOccurrences(
  data: Platforms,
  occurrences: ClassOccurrence[],
): ClassViolation[] {
  const violations: ClassViolation[] = [];
  // One compile per (class, platform); every occurrence of a failing pair is reported.
  const perPlatform: Record<Platform, Map<string, ClassOccurrence[]>> = {
    web: new Map(),
    native: new Map(),
  };
  for (const occ of occurrences) {
    const platforms = filePlatforms(occ.file);
    const { variants } = splitVariants(occ.className);
    for (const variant of variants) {
      const target = SUFFIX_PLATFORM.get(variant);
      if (target !== undefined) {
        for (const p of platforms) {
          if (p !== target) {
            platforms.delete(p);
          }
        }
      }
    }
    if (platforms.size === 0) {
      violations.push({
        ...occ,
        reason: "the class can never apply on this file's platforms",
      });
      continue;
    }
    for (const p of platforms) {
      const list = perPlatform[p].get(occ.className) ?? [];
      list.push(occ);
      perPlatform[p].set(occ.className, list);
    }
  }
  for (const platform of Object.keys(perPlatform) as Platform[]) {
    const { ds, declaredVars, markers } = data[platform];
    const classes = [...perPlatform[platform].keys()];
    const compiled = ds.candidatesToCss(classes);
    const report = (occs: ClassOccurrence[], reason: string): void => {
      for (const occ of occs) {
        violations.push({ ...occ, reason });
      }
    };
    for (const [i, cls] of classes.entries()) {
      const occs = perPlatform[platform].get(cls)!;
      const css = compiled[i];
      const { utility } = splitVariants(cls);
      if (css === null || css === undefined) {
        if (!markers.has(utility)) {
          report(occs, `compiles to nothing on ${platform}`);
        }
        continue;
      }
      const family = utilityFamily(utility);
      if (family !== null) {
        for (const [prop, value] of declarations(css)) {
          if (
            !FAMILY_PROPS[family].test(prop) &&
            !(family === "font-size" && typeMetadata(utility, prop, value))
          ) {
            report(occs, `emits ${prop} on ${platform}, outside the ${family} family`);
          }
        }
      }
      for (const v of referencedVars(css)) {
        if (v.startsWith("--tw-") || declaredVars.has(v) || cls.includes(v)) {
          continue;
        }
        report(occs, `references ${v} on ${platform}, which our CSS does not declare`);
      }
    }
  }
  return violations;
}

/** An allowlisted exact class is dead when it compiles to nothing on every platform. */
export function checkExactClasses(data: Platforms): ClassViolation[] {
  const violations: ClassViolation[] = [];
  for (const cls of exactClasses) {
    const outputs = ([data.web.ds, data.native.ds] as const).map(
      (ds) => ds.candidatesToCss([cls])[0],
    );
    if (outputs.every((css) => css === null || css === undefined)) {
      violations.push({ ...exactOccurrence(cls), reason: "compiles to nothing on web and native" });
    }
  }
  return violations;
}

/** Ground truth for one set of occurrences: source assertions plus `checkOccurrences`. */
export async function checkGroundTruth(
  root: string,
  occurrences: ClassOccurrence[],
  entries: Readonly<Record<Platform, PlatformEntry>> = PLATFORM_ENTRIES,
): Promise<ClassViolation[]> {
  const { violations, data } = await loadPlatforms(root, entries);
  return [...violations, ...checkOccurrences(data, occurrences)];
}
