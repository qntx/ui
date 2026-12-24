/** Enforce the shared class-name conventions (see “Class policy”). */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { parseSync } from "oxc-parser";

import { classPolicy, core } from "../packages/ui-tokens/src/build";
import type { ClassOccurrence, ClassViolation } from "./class-ground-truth";
import {
  checkExactClasses,
  checkOccurrences,
  loadPlatforms,
  splitVariants,
  utilityFamily,
} from "./class-ground-truth";

const policy = classPolicy(core);
const {
  allowedVariants,
  colorUtilityPrefixes,
  dataVariantPattern,
  exactClasses,
  forbiddenPatterns,
  platformSuffixes,
  platformSuffixRe,
  utilityPatterns,
} = policy;

export type { ClassViolation } from "./class-ground-truth";

type AstNode = {
  type: string;
  start?: number;
  end?: number;
  alternate?: unknown;
  argument?: unknown;
  arguments?: unknown;
  body?: unknown;
  callee?: unknown;
  computed?: boolean;
  consequent?: unknown;
  cooked?: unknown;
  declaration?: unknown;
  declarations?: unknown;
  elements?: unknown;
  exported?: unknown;
  expression?: unknown;
  expressions?: unknown;
  id?: unknown;
  imported?: unknown;
  init?: unknown;
  key?: unknown;
  kind?: unknown;
  left?: unknown;
  local?: unknown;
  name?: unknown;
  object?: unknown;
  operator?: unknown;
  params?: unknown;
  properties?: unknown;
  property?: unknown;
  quasis?: unknown;
  right?: unknown;
  source?: unknown;
  specifiers?: unknown;
  value?: unknown;
  [key: string]: unknown;
};

/** Oxc-parser's ESTree nodes, read through the loose shape this tool walks. */
function asAst(program: unknown): AstNode {
  return program as AstNode;
}

// Shared dirs apply the full cross-platform allowlist to non-platform files; platform
// files and app code are only checked for token-namespace references (a `text-*`,
// `bg-*` or `border-*` utility must still name a real token).
const SCAN_DIRS: ReadonlyArray<{ dir: string; shared: boolean }> = [
  { dir: "packages/ui/src", shared: true },
];
const SKIP_DIRS = new Set(["generated", "node_modules"]);
const FILE_RE = /\.(ts|tsx)$/;
const TEST_RE = /\.(test|spec|d)\.tsx?$/;
const CLASS_NAME_RE = /^[a-z][A-Za-z0-9]*ClassName$/;

function isClassAttr(name: string): boolean {
  return name === "className" || CLASS_NAME_RE.test(name);
}

function isNode(value: unknown): value is AstNode {
  return typeof value === "object" && value !== null && typeof (value as AstNode).type === "string";
}

function arr(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function obj(value: unknown): AstNode | undefined {
  return isNode(value) ? value : undefined;
}

const SKIP_KEYS = new Set(["parent", "key", "value", "callee", "computed", "optional"]);

function* childNodes(node: AstNode): Generator<AstNode> {
  for (const [key, value] of Object.entries(node)) {
    if (SKIP_KEYS.has(key)) {
      continue;
    }
    if (isNode(value)) {
      yield value;
    } else if (Array.isArray(value)) {
      for (const item of value) {
        if (isNode(item)) {
          yield item;
        }
      }
    }
  }
}

function textSlice(source: string, node: AstNode): string {
  const start = typeof node.start === "number" ? node.start : 0;
  const end = typeof node.end === "number" ? node.end : start;
  return source.slice(start, end);
}

function walkFiles(
  dir: string,
  sharedDir: boolean,
  out: Array<{ path: string; shared: boolean }> = [],
): Array<{ path: string; shared: boolean }> {
  for (const entry of readdirSync(dir).toSorted()) {
    if (SKIP_DIRS.has(entry)) {
      continue;
    }
    const path = join(dir, entry);
    const stat = statSync(path);
    if (stat.isDirectory()) {
      walkFiles(path, sharedDir, out);
    } else if (FILE_RE.test(entry) && !TEST_RE.test(entry)) {
      out.push({ path, shared: sharedDir && !platformSuffixRe.test(entry) });
    }
  }
  return out;
}

type ScanMode = "shared" | "token";

function fileMode(rel: string): ScanMode {
  for (const { dir, shared } of SCAN_DIRS) {
    if (rel.startsWith(`${dir}/`)) {
      return shared && !platformSuffixRe.test(rel) ? "shared" : "token";
    }
  }
  return "token";
}

// CSS colors only exist inside the token system: every other source file must reference a
// token (class, CSS var or resolved value) instead of a literal. `boot-tokens.ts` paints the
// pre-hydration background before the stylesheet loads, so it is the one sanctioned exception.
const COLOR_LITERAL_RE =
  /^(?:#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|(?:rgba?|hsla?)\()/i;
const COLOR_EXCLUDED = /^(?:packages\/ui-tokens\/|packages\/ui\/src\/gallery\/fixtures\/)/;

function collectColorLiterals(
  node: AstNode,
  source: string,
  file: string,
  out: ClassViolation[],
): void {
  if (
    node.type === "Literal" &&
    typeof node.value === "string" &&
    COLOR_LITERAL_RE.test(node.value)
  ) {
    const pos = lineCol(source, typeof node.start === "number" ? node.start : 0);
    out.push({
      file,
      line: pos.line,
      col: pos.col,
      className: node.value,
      reason: "raw CSS color literal; use a design token",
    });
  }
  for (const child of childNodes(node)) {
    collectColorLiterals(child, source, file, out);
  }
  const { value } = node;
  if ((node.type === "Property" || node.type === "JSXAttribute") && isNode(value)) {
    collectColorLiterals(value, source, file, out);
  }
}

function lineCol(source: string, start: number): { line: number; col: number } {
  let line = 1;
  let col = 1;
  for (let i = 0; i < start; i++) {
    if (source[i] === "\n") {
      line++;
      col = 1;
    } else {
      col++;
    }
  }
  return { line, col };
}

// Note content takes its radius from `useSurfaceRadius()` — the classic `rounded-*` sizes are
// banned inside the content/note trees so card-level radii never drift again.
const SURFACE_RADIUS_DIRS = /^packages\/features\/src\/(?:content|note)\//;
const CLASSIC_RADIUS_RE = /^rounded(?:-[a-z]{1,2})?-(?:sm|md|lg|xl)$/;

function surfaceRadiusReason(utility: string, file: string): string | null {
  return SURFACE_RADIUS_DIRS.test(file) && CLASSIC_RADIUS_RE.test(utility)
    ? `${utility} is banned in note content; take the radius from useSurfaceRadius()`
    : null;
}

function variantReason(variants: string[]): string | null {
  for (let i = 0; i < variants.length; i++) {
    const v = variants[i]!;
    if (allowedVariants.has(v) || dataVariantPattern.test(v)) {
      continue;
    }
    const bracketedPresence = /^data-\[([a-z][a-z0-9-]*)\]$/.exec(v)?.[1];
    if (bracketedPresence !== undefined) {
      return `variant data-[${bracketedPresence}]: write the canonical data-${bracketedPresence}: instead`;
    }
    if (v === "hover") {
      if (i > 0 && variants[i - 1] === "web") {
        continue;
      }
      return "bare hover: is web-only; write web:hover:…";
    }
    if (v === "dark") {
      return "dark: is not allowed; use semantic color tokens";
    }
    if (v.startsWith("group") || v.startsWith("peer")) {
      return `variant ${v}: group-*/peer-* are not supported on native`;
    }
    return `variant ${v}: is not in the shared class allowlist`;
  }
  return null;
}

// Platform files keep only the theme-relevant bans: dark themes come from semantic tokens and a
// bracketed presence data variant still has to use its canonical shorthand.
function tokenVariantReason(variants: string[]): string | null {
  for (const v of variants) {
    if (v === "dark") {
      return "dark: is not allowed; use semantic color tokens";
    }
    const bracketedPresence = /^data-\[([a-z][a-z0-9-]*)\]$/.exec(v)?.[1];
    if (bracketedPresence !== undefined) {
      return `variant data-[${bracketedPresence}]: write the canonical data-${bracketedPresence}: instead`;
    }
  }
  return null;
}

export function classReason(className: string, mode: ScanMode = "shared"): string | null {
  const { variants, utility } = splitVariants(className);
  if (utility === "") {
    return "empty utility";
  }
  if (mode === "token") {
    return tokenVariantReason(variants) ?? tokenReason(utility);
  }
  return variantReason(variants) ?? utilityReason(utility);
}

const BORDER_SIDE_WIDTH = /^border-[lrtbxyse](?:-(?:\d+|hairline))?$/;

// The text-base ban lives in forbiddenPatterns; token mode reuses its reason.
const TEXT_BASE_REASON = forbiddenPatterns.find(({ re }) => re.test("text-base"))!.reason;

/**
 * A colour-namespace argument must name a semantic or builtin token; anything else is rejected.
 * `undefined` means the utility is not in a colour namespace at all.
 */
function colorArgReason(normalized: string): string | null | undefined {
  for (const prefix of colorUtilityPrefixes) {
    const name = `${prefix}-`;
    if (!normalized.startsWith(name)) {
      continue;
    }
    const arg = normalized.slice(name.length).split("/")[0] ?? "";
    if (prefix === "text" && arg === "base") {
      return TEXT_BASE_REASON;
    }
    if (utilityFamily(normalized) !== null) {
      return null;
    }
    return `${name}${arg} is not a semantic token; use tokens from the design system`;
  }
  return undefined;
}

function tokenReason(utility: string): string | null {
  const normalized = utility.startsWith("-") ? utility.slice(1) : utility;
  if (normalized.includes("[") || normalized.includes("(")) {
    return null;
  }
  if (exactClasses.has(normalized) || BORDER_SIDE_WIDTH.test(normalized)) {
    return null;
  }
  for (const re of utilityPatterns) {
    if (re.test(normalized)) {
      return null;
    }
  }
  return colorArgReason(normalized) ?? null;
}

function utilityReason(utility: string): string | null {
  const normalized = utility.startsWith("-") ? utility.slice(1) : utility;
  for (const { re, reason } of forbiddenPatterns) {
    if (re.test(normalized)) {
      return reason;
    }
  }
  if (normalized.includes("[") || normalized.includes("(")) {
    return `[…]/(…) arbitrary values are banned in shared files; keep variants to the token set`;
  }
  if (exactClasses.has(normalized)) {
    return null;
  }
  for (const re of utilityPatterns) {
    if (re.test(normalized)) {
      return null;
    }
  }
  const colorReason = colorArgReason(normalized);
  return colorReason === undefined ? "not in the shared class allowlist" : colorReason;
}

type Binding =
  | { kind: "const"; init: AstNode }
  | { kind: "mutable" }
  | { kind: "param" }
  | { kind: "fn"; node: AstNode }
  | { kind: "import"; source: string; imported: string };

type Scope = Map<string, Binding>;

type FileEntry = {
  abs: string;
  rel: string;
  source: string;
  program: AstNode;
  mode: ScanMode;
  moduleScope: Scope;
  exportBindings: Map<string, Binding>;
  reexports: Array<{ source: string; local: string; exported: string }>;
  starSources: string[];
};

type ScanState = {
  purpose: "classes" | "copy";
  root: string;
  violations: ClassViolation[];
  occurrences: ClassOccurrence[];
  files: Map<string, FileEntry | null>;
  seenLiterals: Set<string>;
  resolving: Set<string>;
  moduleCache: Map<string, FileEntry[] | null>;
  packages: Map<string, string> | null;
};

function specifierName(node: AstNode | undefined): string | undefined {
  if (!isNode(node)) {
    return undefined;
  }
  if (node.type === "Identifier" && typeof node.name === "string") {
    return node.name;
  }
  if (node.type === "Literal" && typeof node.value === "string") {
    return node.value;
  }
  return undefined;
}

function bindPattern(node: AstNode, scope: Scope): void {
  switch (node.type) {
    case "Identifier":
      if (typeof node.name === "string") {
        scope.set(node.name, { kind: "param" });
      }
      return;

    case "ObjectPattern":
      for (const prop of arr(node.properties)) {
        if (!isNode(prop)) {
          continue;
        }
        if (prop.type === "RestElement") {
          bindPattern(obj(prop.argument)!, scope);
        } else {
          const value = obj(prop.value);
          if (value) {
            bindPattern(value, scope);
          }
        }
      }
      return;

    case "ArrayPattern":
      for (const el of arr(node.elements)) {
        if (isNode(el)) {
          bindPattern(el, scope);
        }
      }
      return;

    case "AssignmentPattern":
      bindPattern(obj(node.left)!, scope);
      return;

    case "RestElement":
      bindPattern(obj(node.argument)!, scope);
      break;

    default:
      break;
  }
}

function registerDeclarator(decl: AstNode, kind: string, scope: Scope): void {
  const id = obj(decl.id);
  if (!id) {
    return;
  }
  if (id.type === "Identifier" && typeof id.name === "string") {
    const init = obj(decl.init);
    scope.set(id.name, kind === "const" && init ? { kind: "const", init } : { kind: "mutable" });
    return;
  }
  bindPattern(id, scope);
}

function hoistFunctions(node: AstNode | undefined, scope: Scope): void {
  const stmts =
    node === undefined
      ? []
      : node.type === "Program" || node.type === "BlockStatement" || node.type === "StaticBlock"
        ? arr(node.body)
        : [node];
  for (const stmt of stmts) {
    if (isNode(stmt) && stmt.type === "FunctionDeclaration") {
      const id = obj(stmt.id);
      if (id && typeof id.name === "string") {
        scope.set(id.name, { kind: "fn", node: stmt });
      }
    }
  }
}

function registerDeclaration(node: AstNode, scope: Scope): void {
  if (node.type === "VariableDeclaration") {
    const kind = typeof node.kind === "string" ? node.kind : "let";
    for (const d of arr(node.declarations)) {
      if (isNode(d)) {
        registerDeclarator(d, kind, scope);
      }
    }
  } else if (node.type === "FunctionDeclaration") {
    const id = obj(node.id);
    if (id && typeof id.name === "string") {
      scope.set(id.name, { kind: "fn", node });
    }
  }
}

function loadPackageExports(state: ScanState): Map<string, string> {
  if (state.packages !== null) {
    return state.packages;
  }
  const packages = new Map<string, string>();
  const dir = join(state.root, "packages");
  if (existsSync(dir)) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory()) {
        continue;
      }
      const manifest = join(dir, entry.name, "package.json");
      if (!existsSync(manifest)) {
        continue;
      }
      const pkg = JSON.parse(readFileSync(manifest, "utf8")) as { name?: string };
      if (typeof pkg.name === "string") {
        packages.set(pkg.name, join(dir, entry.name));
      }
    }
  }
  state.packages = packages;
  return packages;
}

function exportTarget(exports: unknown, subpath: string): string | undefined {
  if (!isNode(exports)) {
    return typeof exports === "string" && subpath === "." ? exports : undefined;
  }
  const entry = (exports as Record<string, unknown>)[subpath];
  if (typeof entry === "string") {
    return entry;
  }
  if (isNode(entry)) {
    for (const key of ["types", "import", "default", "source"]) {
      const value = (entry as Record<string, unknown>)[key];
      if (typeof value === "string") {
        return value;
      }
    }
    for (const value of Object.values(entry)) {
      if (typeof value === "string") {
        return value;
      }
    }
  }
  return undefined;
}

function importerOrder(importerRel: string): string[] | null {
  const suffix = platformSuffixRe.exec(importerRel)?.[1];
  switch (suffix) {
    case "web":
      return ["web", ""];
    case "native":
      return ["native", "ios", "android", ""];
    case "ios":
      return ["ios", "native", ""];
    case "android":
      return ["android", "native", ""];
    default:
      return null;
  }
}

const TS_EXTS = [".tsx", ".ts"];
const ALL_SUFFIXES = [...platformSuffixes.web, ...platformSuffixes.native];

function isScannedPath(rel: string): boolean {
  return SCAN_DIRS.some(({ dir }) => rel.startsWith(`${dir}/`));
}

function hitFile(state: ScanState, abs: string): FileEntry | null {
  const rel = relative(state.root, abs).split(sep).join("/");
  if (!isScannedPath(rel)) {
    return null;
  }
  return ensureFile(state, abs, rel);
}

function resolveModulePath(
  state: ScanState,
  fromAbs: string,
  fromRel: string,
  source: string,
): FileEntry[] | null {
  const key = `${fromAbs}${source}`;
  const cached = state.moduleCache.get(key);
  if (cached !== undefined) {
    return cached;
  }
  let base: string | null = null;
  if (source.startsWith(".")) {
    base = resolve(dirname(fromAbs), source);
  } else {
    const slash = source.startsWith("@") ? source.indexOf("/") : -1;
    const at = slash === -1 ? source.indexOf("/") : source.indexOf("/", slash + 1);
    const pkgName = at === -1 ? source : source.slice(0, at);
    const subpath = at === -1 ? "." : `.${source.slice(at)}`;
    const pkgDir = loadPackageExports(state).get(pkgName);
    if (pkgDir !== undefined) {
      const manifest = JSON.parse(readFileSync(join(pkgDir, "package.json"), "utf8")) as {
        exports?: unknown;
      };
      const target = exportTarget(manifest.exports, subpath);
      if (target !== undefined) {
        base = resolve(pkgDir, target);
      }
    }
  }
  let result: FileEntry[] | null = null;
  if (base !== null) {
    const order = importerOrder(fromRel);
    const hits: FileEntry[] = [];
    if (order === null) {
      // A shared importer gets the base file or, failing that, every platform variant.
      const bases = [base, `${base}/index`];
      for (const b of bases) {
        for (const ext of TS_EXTS) {
          const hit = existsSync(`${b}${ext}`) ? hitFile(state, `${b}${ext}`) : null;
          if (hit !== null) {
            hits.push(hit);
          }
        }
      }
      if (hits.length === 0) {
        for (const b of bases) {
          for (const suffix of ALL_SUFFIXES) {
            for (const ext of TS_EXTS) {
              const candidate = `${b}.${suffix}${ext}`;
              const hit = existsSync(candidate) ? hitFile(state, candidate) : null;
              if (hit !== null) {
                hits.push(hit);
              }
            }
          }
        }
      }
    } else {
      outer: for (const b of [base, `${base}/index`]) {
        for (const suffix of order) {
          for (const ext of TS_EXTS) {
            const candidate = suffix === "" ? `${b}${ext}` : `${b}.${suffix}${ext}`;
            const hit = existsSync(candidate) ? hitFile(state, candidate) : null;
            if (hit !== null) {
              hits.push(hit);
              break outer;
            }
          }
        }
      }
    }
    result = hits.length > 0 ? hits : null;
  }
  state.moduleCache.set(key, result);
  return result;
}

function ensureFile(state: ScanState, abs: string, rel: string): FileEntry | null {
  const cached = state.files.get(abs);
  if (cached !== undefined) {
    return cached;
  }
  const source = readFileSync(abs, "utf8");
  const { program, errors } = parseSync(abs, source, { sourceType: "module" });
  if (errors.length > 0) {
    state.violations.push({
      file: rel,
      line: 1,
      col: 1,
      className: "<file>",
      reason: `parse failed: ${errors[0]?.message ?? "unknown error"}`,
    });
    state.files.set(abs, null);
    return null;
  }
  const moduleScope: Scope = new Map();
  const exportBindings = new Map<string, Binding>();
  const reexports: Array<{ source: string; local: string; exported: string }> = [];
  const starSources: string[] = [];
  hoistFunctions(asAst(program), moduleScope);
  for (const stmt of arr(asAst(program).body)) {
    if (!isNode(stmt)) {
      continue;
    }
    if (stmt.type === "ImportDeclaration") {
      const src = obj(stmt.source);
      const sourceValue = src && typeof src.value === "string" ? src.value : undefined;
      if (sourceValue === undefined) {
        continue;
      }
      for (const spec of arr(stmt.specifiers)) {
        if (!isNode(spec)) {
          continue;
        }
        const local = obj(spec.local);
        const localName = local && typeof local.name === "string" ? local.name : undefined;
        if (localName === undefined) {
          continue;
        }
        let imported = localName;
        if (spec.type === "ImportSpecifier") {
          imported = specifierName(obj(spec.imported)) ?? localName;
        } else if (spec.type === "ImportDefaultSpecifier") {
          imported = "default";
        } else if (spec.type === "ImportNamespaceSpecifier") {
          imported = "*";
        }
        moduleScope.set(localName, { kind: "import", source: sourceValue, imported });
      }
    } else if (stmt.type === "ExportNamedDeclaration") {
      const declaration = obj(stmt.declaration);
      if (declaration) {
        registerDeclaration(declaration, moduleScope);
        if (declaration.type === "VariableDeclaration") {
          for (const d of arr(declaration.declarations)) {
            const id = isNode(d) ? obj(d.id) : undefined;
            if (id?.type === "Identifier" && typeof id.name === "string") {
              const binding = moduleScope.get(id.name);
              if (binding) {
                exportBindings.set(id.name, binding);
              }
            }
          }
        } else if (declaration.type === "FunctionDeclaration") {
          const id = obj(declaration.id);
          if (id && typeof id.name === "string") {
            exportBindings.set(id.name, { kind: "fn", node: declaration });
          }
        }
      } else {
        const src = obj(stmt.source);
        const sourceValue = src && typeof src.value === "string" ? src.value : undefined;
        for (const spec of arr(stmt.specifiers)) {
          if (!isNode(spec) || spec.type !== "ExportSpecifier") {
            continue;
          }
          const exported = specifierName(obj(spec.exported));
          const local = specifierName(obj(spec.local));
          if (exported === undefined || local === undefined) {
            continue;
          }
          if (sourceValue !== undefined) {
            reexports.push({ source: sourceValue, local, exported });
          }
        }
      }
    } else if (stmt.type === "ExportDefaultDeclaration") {
      const declaration = obj(stmt.declaration);
      if (declaration) {
        exportBindings.set("default", { kind: "const", init: declaration });
      }
    } else if (stmt.type === "ExportAllDeclaration") {
      const src = obj(stmt.source);
      if (src && typeof src.value === "string") {
        starSources.push(src.value);
      }
    } else {
      registerDeclaration(stmt, moduleScope);
    }
  }
  // Specifier exports (`export { x }`) point back into module scope now that every
  // top-level binding is registered.
  for (const stmt of arr(asAst(program).body)) {
    if (!isNode(stmt) || stmt.type !== "ExportNamedDeclaration" || obj(stmt.declaration)) {
      continue;
    }
    const src = obj(stmt.source);
    if (src) {
      continue;
    }
    for (const spec of arr(stmt.specifiers)) {
      if (!isNode(spec) || spec.type !== "ExportSpecifier") {
        continue;
      }
      const exported = specifierName(obj(spec.exported));
      const local = specifierName(obj(spec.local));
      if (exported === undefined || local === undefined) {
        continue;
      }
      const binding = moduleScope.get(local);
      if (binding) {
        exportBindings.set(exported, binding);
      }
    }
  }
  const entry: FileEntry = {
    abs,
    rel,
    source,
    program: asAst(program),
    mode: fileMode(rel),
    moduleScope,
    exportBindings,
    reexports,
    starSources,
  };
  state.files.set(abs, entry);
  return entry;
}

function resolveExport(
  state: ScanState,
  fctx: FileEntry,
  name: string,
  visited: Set<string>,
): Array<{ fctx: FileEntry; binding: Binding }> {
  const key = `${fctx.abs}${name}`;
  if (visited.has(key)) {
    return [];
  }
  visited.add(key);
  const out: Array<{ fctx: FileEntry; binding: Binding }> = [];
  const direct = fctx.exportBindings.get(name);
  if (direct) {
    out.push({ fctx, binding: direct });
  }
  for (const re of fctx.reexports) {
    if (re.exported !== name) {
      continue;
    }
    for (const target of resolveModulePath(state, fctx.abs, fctx.rel, re.source) ?? []) {
      out.push(...resolveExport(state, target, re.local, visited));
    }
  }
  if (out.length === 0) {
    for (const source of fctx.starSources) {
      for (const target of resolveModulePath(state, fctx.abs, fctx.rel, source) ?? []) {
        out.push(...resolveExport(state, target, name, visited));
      }
    }
  }
  return out;
}

function importBindings(
  state: ScanState,
  fctx: FileEntry,
  binding: Extract<Binding, { kind: "import" }>,
  importedOverride?: string,
): Array<{ fctx: FileEntry; binding: Binding }> | null {
  const imported = importedOverride ?? binding.imported;
  const targets = resolveModulePath(state, fctx.abs, fctx.rel, binding.source);
  if (targets === null) {
    return null;
  }
  const out: Array<{ fctx: FileEntry; binding: Binding }> = [];
  for (const target of targets) {
    out.push(...resolveExport(state, target, imported, new Set()));
  }
  return out;
}

function violate(state: ScanState, fctx: FileEntry, node: AstNode, reason: string): void {
  const pos = lineCol(fctx.source, typeof node.start === "number" ? node.start : 0);
  state.violations.push({
    file: fctx.rel,
    line: pos.line,
    col: pos.col,
    className: textSlice(fctx.source, node).slice(0, 80),
    reason,
  });
}

function reportClassString(state: ScanState, fctx: FileEntry, value: string, start: number): void {
  const key = `${fctx.abs}:${start}`;
  if (state.seenLiterals.has(key)) {
    return;
  }
  state.seenLiterals.add(key);
  const pos = lineCol(fctx.source, start);
  const pattern = /\S+/g;
  let m: RegExpExecArray | null;
  while ((m = pattern.exec(value)) !== null) {
    const [candidate] = m;
    const { utility } = splitVariants(candidate);
    const reason = classReason(candidate, fctx.mode) ?? surfaceRadiusReason(utility, fctx.rel);
    const prefix = value.slice(0, m.index);
    const extraLines = (prefix.match(/\n/g) ?? []).length;
    const line = pos.line + extraLines;
    const col = extraLines > 0 ? prefix.length - prefix.lastIndexOf("\n") : pos.col + m.index;
    state.occurrences.push({ file: fctx.rel, line, col, className: candidate });
    if (reason !== null) {
      state.violations.push({ file: fctx.rel, line, col, className: candidate, reason });
    }
  }
}

function lookup(scopes: Scope[], name: string): { binding: Binding; scopes: Scope[] } | null {
  for (let i = scopes.length - 1; i >= 0; i--) {
    const binding = scopes[i]!.get(name);
    if (binding !== undefined) {
      return { binding, scopes: scopes.slice(0, i + 1) };
    }
  }
  return null;
}

const UNWRAP_TYPES = new Set([
  "ParenthesizedExpression",
  "TSAsExpression",
  "TSSatisfiesExpression",
  "TSNonNullExpression",
  "TSTypeAssertion",
  "ChainExpression",
]);

const NO_CLASS_TYPES = new Set([
  "UnaryExpression",
  "UpdateExpression",
  "AwaitExpression",
  "BooleanLiteral",
  "NumericLiteral",
  "NullLiteral",
  "BigIntLiteral",
  "RegExpLiteral",
]);

const FUNCTION_TYPES = new Set([
  "FunctionDeclaration",
  "FunctionExpression",
  "ArrowFunctionExpression",
]);

function isCvaDerived(
  state: ScanState,
  node: AstNode,
  scopes: Scope[],
  fctx: FileEntry,
  seen: Set<string>,
): boolean {
  if (node.type !== "CallExpression") {
    return false;
  }
  const callee = obj(node.callee);
  if (!callee || callee.type !== "Identifier" || typeof callee.name !== "string") {
    return false;
  }
  if (callee.name === "cva") {
    return true;
  }
  const guard = `${fctx.abs}:${typeof callee.start === "number" ? callee.start : 0}`;
  if (seen.has(guard)) {
    return false;
  }
  seen.add(guard);
  const hit = lookup(scopes, callee.name);
  if (!hit) {
    return false;
  }
  if (hit.binding.kind === "const") {
    return isCvaDerived(state, hit.binding.init, hit.scopes, fctx, seen);
  }
  if (hit.binding.kind === "import") {
    for (const { fctx: tctx, binding } of importBindings(state, fctx, hit.binding) ?? []) {
      if (
        binding.kind === "const" &&
        isCvaDerived(state, binding.init, [tctx.moduleScope], tctx, seen)
      ) {
        return true;
      }
    }
  }
  return false;
}

function returnExprs(fn: AstNode): AstNode[] {
  const body = obj(fn.body);
  if (!body) {
    return [];
  }
  if (body.type !== "BlockStatement") {
    return [body];
  }
  const out: AstNode[] = [];
  const visit = (n: AstNode): void => {
    if (FUNCTION_TYPES.has(n.type)) {
      return;
    }
    if (n.type === "ReturnStatement") {
      const arg = obj(n.argument);
      if (arg) {
        out.push(arg);
      }
      return;
    }
    for (const c of childNodes(n)) {
      visit(c);
    }
  };
  for (const stmt of arr(body.body)) {
    if (isNode(stmt)) {
      visit(stmt);
    }
  }
  return out;
}

function paramScopeOf(fn: AstNode): Scope {
  const scope: Scope = new Map();
  for (const p of arr(fn.params)) {
    if (isNode(p)) {
      bindPattern(p, scope);
    }
  }
  return scope;
}

/**
 * A resolved class value: `node` is an AST leaf the sink interprets (literal, static template, clsx
 * object), `param` is a parameter or parameter property that must name a *ClassName prop, `fail` is
 * a branch that cannot be verified. Every branch of an expression is kept — a conditional or spread
 * never hides a failing sibling.
 */
type Value =
  | { kind: "node"; node: AstNode; fctx: FileEntry; scopes: Scope[] }
  | { kind: "param"; node: AstNode; fctx: FileEntry; name: string | undefined }
  | { kind: "fail"; node: AstNode; fctx: FileEntry; reason: string };

function unverifiable(node: AstNode, fctx: FileEntry): Value {
  return { kind: "fail", node, fctx, reason: "cannot verify this class value statically" };
}

function resolveExpr(state: ScanState, node: AstNode, scopes: Scope[], fctx: FileEntry): Value[] {
  // Member and call nodes share `start` with their object/callee — key the cycle guard on the
  // full span so an expression never blocks resolving what it wraps.
  const guard = `${fctx.abs}:${typeof node.start === "number" ? node.start : 0}:${typeof node.end === "number" ? node.end : 0}`;
  if (state.resolving.has(guard)) {
    return [];
  }
  state.resolving.add(guard);
  try {
    return resolveExprInner(state, node, scopes, fctx);
  } finally {
    state.resolving.delete(guard);
  }
}

function resolveExprInner(
  state: ScanState,
  node: AstNode,
  scopes: Scope[],
  fctx: FileEntry,
): Value[] {
  switch (node.type) {
    case "Literal":
    case "TemplateElement":
    case "ObjectExpression":
      return [{ kind: "node", node, fctx, scopes }];
    case "BinaryExpression":
      if (state.purpose !== "copy" || node.operator !== "+") {
        return [];
      }
      return [node.left, node.right]
        .filter(isNode)
        .flatMap((item) => resolveExpr(state, item, scopes, fctx));
    case "TemplateLiteral":
      if (state.purpose === "copy") {
        return [...arr(node.quasis), ...arr(node.expressions)]
          .filter(isNode)
          .flatMap((item) => resolveExpr(state, item, scopes, fctx));
      }
      return arr(node.expressions).length > 0
        ? [
            {
              kind: "fail",
              node,
              fctx,
              reason: "class values must be static strings; compose them with cn()",
            },
          ]
        : [{ kind: "node", node, fctx, scopes }];
    case "ArrayExpression":
      return arr(node.elements)
        .filter(isNode)
        .flatMap((el) => resolveExpr(state, el, scopes, fctx));
    case "Identifier": {
      const name = node.name as string;
      if (name === "undefined") {
        return [];
      }
      const hit = lookup(scopes, name);
      if (!hit) {
        return [unverifiable(node, fctx)];
      }
      const { binding, scopes: declScopes } = hit;
      switch (binding.kind) {
        case "const":
          return resolveExpr(state, binding.init, declScopes, fctx);
        case "mutable":
          return [{ kind: "fail", node, fctx, reason: "class values must be const" }];
        case "param":
          return [{ kind: "param", node, fctx, name }];
        case "import":
          return resolveImport(state, fctx, binding, node);
        default:
          return [unverifiable(node, fctx)];
      }
    }
    case "ConditionalExpression": {
      const out: Value[] = [];
      const cons = obj(node.consequent);
      const alt = obj(node.alternate);
      if (cons) {
        out.push(...resolveExpr(state, cons, scopes, fctx));
      }
      if (alt) {
        out.push(...resolveExpr(state, alt, scopes, fctx));
      }
      return out;
    }
    case "LogicalExpression": {
      const right = obj(node.right);
      if (node.operator === "&&") {
        return right ? resolveExpr(state, right, scopes, fctx) : [];
      }
      const left = obj(node.left);
      const out: Value[] = [];
      if (left) {
        out.push(...resolveExpr(state, left, scopes, fctx));
      }
      if (right) {
        out.push(...resolveExpr(state, right, scopes, fctx));
      }
      return out;
    }
    case "MemberExpression": {
      const object = obj(node.object);
      if (!object) {
        return [unverifiable(node, fctx)];
      }
      const computed = node.computed === true;
      const propName = computed ? undefined : memberName(node);
      // `ns.X` through a namespace import resolves the named export directly.
      if (object.type === "Identifier" && typeof object.name === "string") {
        const hit = lookup(scopes, object.name);
        if (hit?.binding.kind === "import" && hit.binding.imported === "*") {
          return resolveImport(state, fctx, hit.binding, node, propName);
        }
      }
      const out: Value[] = [];
      let found = false;
      for (const base of resolveExpr(state, object, scopes, fctx)) {
        const selected = selectMember(state, base, propName, computed, node);
        if (selected !== null) {
          found = true;
          out.push(...selected);
        }
      }
      return found ? out : [unverifiable(node, fctx)];
    }
    case "CallExpression": {
      const callee = obj(node.callee);
      if (!callee || callee.type !== "Identifier" || typeof callee.name !== "string") {
        return [unverifiable(node, fctx)];
      }
      const { name } = callee;
      if (name === "cn") {
        return nodeArgs(node).flatMap((arg) => resolveExpr(state, arg, scopes, fctx));
      }
      if (name === "cva") {
        return cvaValues(node).flatMap((value) => resolveExpr(state, value, scopes, fctx));
      }
      if (name === "useTokenColor" || name === "useResolveClassNames") {
        const [first] = nodeArgs(node);
        return first ? resolveExpr(state, first, scopes, fctx) : [];
      }
      const hit = lookup(scopes, name);
      if (!hit) {
        return [unverifiable(node, fctx)];
      }
      return callValues(state, fctx, hit.binding, hit.scopes, node, scopes, fctx);
    }
    case "JSXEmptyExpression":
      return [];
    default:
      if (UNWRAP_TYPES.has(node.type)) {
        const inner = obj(node.expression);
        return inner ? resolveExpr(state, inner, scopes, fctx) : [];
      }
      if (NO_CLASS_TYPES.has(node.type)) {
        return [];
      }
      return [unverifiable(node, fctx)];
  }
}

function memberName(node: AstNode): string | undefined {
  const prop = obj(node.property);
  if (!prop) {
    return undefined;
  }
  if (prop.type === "Identifier" && typeof prop.name === "string") {
    return prop.name;
  }
  if (prop.type === "Literal" && typeof prop.value === "string") {
    return prop.value;
  }
  return undefined;
}

function propertyKeyName(prop: AstNode): string | undefined {
  const key = obj(prop.key);
  if (!key) {
    return undefined;
  }
  if (key.type === "Identifier" && typeof key.name === "string") {
    return key.name;
  }
  if (key.type === "Literal" && typeof key.value === "string") {
    return key.value;
  }
  return undefined;
}

/**
 * Applies one member access to a resolved value: an object yields the named property (or every
 * value for a computed key, spreads resolved through their argument), an array yields its elements
 * for a computed key, and a param keeps the accessed name for the *ClassName rule. `null` means the
 * value carries no such member and contributes nothing.
 */
function selectMember(
  state: ScanState,
  base: Value,
  propName: string | undefined,
  computed: boolean,
  ref: AstNode,
): Value[] | null {
  switch (base.kind) {
    case "fail":
      return [base];
    case "param":
      return [{ kind: "param", node: ref, fctx: base.fctx, name: computed ? undefined : propName }];
    case "node": {
      const target = base.node;
      if (target.type === "ObjectExpression") {
        const out: Value[] = [];
        let found = false;
        for (const prop of arr(target.properties)) {
          if (!isNode(prop)) {
            continue;
          }
          if (prop.type === "SpreadElement") {
            found = true;
            const arg = obj(prop.argument);
            if (!arg) {
              out.push(unverifiable(prop, base.fctx));
              continue;
            }
            for (const spread of resolveExpr(state, arg, base.scopes, base.fctx)) {
              const selected = selectMember(state, spread, propName, computed, ref);
              if (selected !== null) {
                out.push(...selected);
              }
            }
            continue;
          }
          const value = obj(prop.value);
          if (!value) {
            continue;
          }
          if (computed || propertyKeyName(prop) === propName) {
            found = true;
            out.push(...resolveExpr(state, value, base.scopes, base.fctx));
          }
        }
        return found ? out : null;
      }
      if (target.type === "ArrayExpression") {
        if (!computed) {
          return null;
        }
        return arr(target.elements)
          .filter(isNode)
          .flatMap((el) => resolveExpr(state, el, base.scopes, base.fctx));
      }
      return null;
    }
  }
}

function resolveImport(
  state: ScanState,
  fctx: FileEntry,
  binding: Extract<Binding, { kind: "import" }>,
  ref: AstNode,
  propName?: string,
): Value[] {
  const imported = propName ?? binding.imported;
  const hits = importBindings(state, fctx, binding, propName);
  if (hits === null) {
    return [
      {
        kind: "fail",
        node: ref,
        fctx,
        reason: "class values must come from scanned sources; this import cannot be resolved",
      },
    ];
  }
  if (hits.length === 0) {
    return [
      {
        kind: "fail",
        node: ref,
        fctx,
        reason: `the import does not export ${imported}; cannot verify this class value`,
      },
    ];
  }
  return hits.flatMap((hit) => resolveExportBinding(state, hit.fctx, hit.binding, ref));
}

function resolveExportBinding(
  state: ScanState,
  fctx: FileEntry,
  binding: Binding,
  ref: AstNode,
): Value[] {
  switch (binding.kind) {
    case "const":
      return resolveExpr(state, binding.init, [fctx.moduleScope], fctx);
    case "import":
      return resolveImport(state, fctx, binding, ref);
    default:
      return [unverifiable(ref, fctx)];
  }
}

/**
 * The terminals a call yields: the callee's returns resolved in its own scope and file, or — for a
 * cva-derived callee — its class/className arguments resolved at the call site.
 */
function callValues(
  state: ScanState,
  defCtx: FileEntry,
  binding: Binding,
  declScopes: Scope[],
  call: AstNode,
  callScopes: Scope[],
  callCtx: FileEntry,
): Value[] {
  switch (binding.kind) {
    case "fn": {
      const fnScopes = [...declScopes, paramScopeOf(binding.node)];
      return returnExprs(binding.node).flatMap((ret) => resolveExpr(state, ret, fnScopes, defCtx));
    }
    case "const": {
      const { init } = binding;
      if (FUNCTION_TYPES.has(init.type)) {
        const fnScopes = [...declScopes, paramScopeOf(init)];
        return returnExprs(init).flatMap((ret) => resolveExpr(state, ret, fnScopes, defCtx));
      }
      if (isCvaDerived(state, init, declScopes, defCtx, new Set())) {
        return cvaCallClassArgs(call).flatMap((value) =>
          resolveExpr(state, value, callScopes, callCtx),
        );
      }
      return [unverifiable(call, callCtx)];
    }
    case "import": {
      const hits = importBindings(state, defCtx, binding);
      if (hits === null || hits.length === 0) {
        return [unverifiable(call, callCtx)];
      }
      return hits.flatMap((hit) =>
        callValues(state, hit.fctx, hit.binding, [hit.fctx.moduleScope], call, callScopes, callCtx),
      );
    }
    default:
      return [unverifiable(call, callCtx)];
  }
}

/** The class/className arguments of a cva-derived call: `variants({ class: "…" })`. */
function cvaCallClassArgs(call: AstNode): AstNode[] {
  const out: AstNode[] = [];
  for (const arg of nodeArgs(call)) {
    const argObj = obj(arg);
    if (argObj?.type !== "ObjectExpression") {
      continue;
    }
    for (const prop of arr(argObj.properties)) {
      if (!isNode(prop) || prop.type !== "Property") {
        continue;
      }
      const key = propertyKeyName(prop);
      if (key === "class" || key === "className") {
        const value = obj(prop.value);
        if (value) {
          out.push(value);
        }
      }
    }
  }
  return out;
}

/** The class-bearing value nodes of a cva() config: base, variants, compoundVariants, class keys. */
function cvaValues(call: AstNode): AstNode[] {
  const out: AstNode[] = [];
  for (const [i, raw] of nodeArgs(call).entries()) {
    const arg = obj(raw);
    if (!arg) {
      continue;
    }
    if (i === 0) {
      out.push(arg);
      continue;
    }
    if (arg.type !== "ObjectExpression") {
      continue;
    }
    for (const prop of arr(arg.properties)) {
      if (!isNode(prop) || prop.type !== "Property") {
        continue;
      }
      const key = propertyKeyName(prop);
      const value = obj(prop.value);
      if (!value) {
        continue;
      }
      if (key === "variants" && value.type === "ObjectExpression") {
        for (const variantMap of arr(value.properties)) {
          const mapValue = isNode(variantMap) ? obj(variantMap.value) : undefined;
          if (!mapValue) {
            continue;
          }
          if (mapValue.type === "ObjectExpression") {
            for (const entry of arr(mapValue.properties)) {
              const entryValue = isNode(entry) ? obj(entry.value) : undefined;
              if (entryValue) {
                out.push(entryValue);
              }
            }
          } else {
            out.push(mapValue);
          }
        }
      } else if (key === "compoundVariants" && value.type === "ArrayExpression") {
        for (const el of arr(value.elements)) {
          const elObj = obj(el);
          if (elObj?.type !== "ObjectExpression") {
            continue;
          }
          for (const cp of arr(elObj.properties)) {
            if (!isNode(cp) || cp.type !== "Property") {
              continue;
            }
            const cpKey = propertyKeyName(cp);
            if (cpKey === "class" || cpKey === "className") {
              const cpValue = obj(cp.value);
              if (cpValue) {
                out.push(cpValue);
              }
            }
          }
        }
      } else if (key === "class" || key === "className") {
        out.push(value);
      }
    }
  }
  return out;
}

/** Interprets a resolved leaf at a sink: literals are checked, clsx object keys are classes. */
function checkLeaf(state: ScanState, node: AstNode, fctx: FileEntry): void {
  switch (node.type) {
    case "Literal":
      if (typeof node.value === "string") {
        reportClassString(state, fctx, node.value, typeof node.start === "number" ? node.start : 0);
      }
      return;
    case "TemplateLiteral": {
      const cooked = arr(node.quasis)
        .map((q) => (isNode(q) ? ((obj(q.value)?.cooked as string | undefined) ?? "") : ""))
        .join("");
      reportClassString(state, fctx, cooked, typeof node.start === "number" ? node.start : 0);
      return;
    }
    case "ObjectExpression":
      // clsx semantics inside cn(): the keys are the class names.
      for (const prop of arr(node.properties)) {
        if (!isNode(prop) || prop.type !== "Property" || prop.computed === true) {
          violate(
            state,
            fctx,
            isNode(prop) ? prop : node,
            "cannot verify this class value statically",
          );
          continue;
        }
        const key = obj(prop.key);
        if (key?.type === "Literal" && typeof key.value === "string") {
          reportClassString(state, fctx, key.value, typeof key.start === "number" ? key.start : 0);
        } else if (key?.type === "Identifier" && typeof key.name === "string") {
          reportClassString(state, fctx, key.name, typeof key.start === "number" ? key.start : 0);
        } else {
          violate(state, fctx, prop, "cannot verify this class value statically");
        }
      }
      return;
    default:
      violate(state, fctx, node, "cannot verify this class value statically");
  }
}

function applyValue(state: ScanState, value: Value): void {
  switch (value.kind) {
    case "fail":
      violate(state, value.fctx, value.node, value.reason);
      return;
    case "param":
      if (value.name === undefined || !isClassAttr(value.name)) {
        violate(
          state,
          value.fctx,
          value.node,
          `pass classes through a className/*ClassName prop (${value.name ?? "computed key"} is not one)`,
        );
      }
      return;
    case "node":
      checkLeaf(state, value.node, value.fctx);
      break;
  }
}

function checkValue(state: ScanState, fctx: FileEntry, node: AstNode, scopes: Scope[]): void {
  for (const value of resolveExpr(state, node, scopes, fctx)) {
    applyValue(state, value);
  }
}

function jsxAttrName(node: AstNode): string | undefined {
  const { name } = node;
  return isNode(name) && name.type === "JSXIdentifier" && typeof name.name === "string"
    ? name.name
    : undefined;
}

function callName(node: AstNode): string | undefined {
  const callee = obj(node.callee);
  return callee?.type === "Identifier" && typeof callee.name === "string" ? callee.name : undefined;
}

function nodeArgs(node: AstNode): AstNode[] {
  return arr(node.arguments).filter(isNode);
}

function isScopeNode(type: string): boolean {
  return (
    type === "BlockStatement" ||
    type === "ForStatement" ||
    type === "ForInStatement" ||
    type === "ForOfStatement" ||
    type === "CatchClause" ||
    type === "SwitchCase" ||
    type === "StaticBlock"
  );
}

function scanNode(state: ScanState, fctx: FileEntry, checkCopy: boolean): void {
  function copy(value: AstNode, scopes: Scope[]) {
    const expression = value.type === "JSXExpressionContainer" ? obj(value.expression) : value;
    if (!expression) {
      return;
    }
    const values = resolveExpr({ ...state, purpose: "copy" }, expression, scopes, fctx);
    for (const leaf of values) {
      if (leaf.kind !== "node") {
        continue;
      }
      const text =
        leaf.node.type === "TemplateElement"
          ? leaf.node.value && typeof leaf.node.value === "object" && "cooked" in leaf.node.value
            ? leaf.node.value.cooked
            : undefined
          : leaf.node.value;
      if (typeof text === "string" && text.trim()) {
        violate(state, leaf.fctx, leaf.node, "literal copy in JSX");
      }
    }
  }
  const walk = (node: AstNode, scopes: Scope[], noClassProps: boolean): void => {
    switch (node.type) {
      case "JSXElement":
      case "JSXFragment":
        if (checkCopy) {
          for (const child of arr(node["children"])) {
            if (!isNode(child)) {
              continue;
            }
            if (child.type === "JSXExpressionContainer") {
              copy(child, scopes);
            }
            if (child.type === "JSXText" && typeof child.value === "string" && child.value.trim()) {
              violate(state, fctx, child, "literal copy in JSX");
            }
          }
        }
        break;
      case "JSXAttribute": {
        const attr = jsxAttrName(node);
        const value = obj(node.value);
        if (
          checkCopy &&
          attr &&
          /^(children|title|label|aria-label|aria-description|accessibilityLabel|placeholder|alt|accessibilityHint)$/.test(
            attr,
          ) &&
          value
        ) {
          copy(value, scopes);
        }
        if (attr !== undefined && isClassAttr(attr) && !noClassProps) {
          if (value) {
            if (value.type === "Literal" && typeof value.value === "string") {
              reportClassString(
                state,
                fctx,
                value.value,
                typeof value.start === "number" ? value.start : 0,
              );
            } else if (value.type === "JSXExpressionContainer") {
              const expr = obj(value.expression);
              if (expr) {
                checkValue(state, fctx, expr, scopes);
              }
            }
          }
          return;
        }
        if (value) {
          walk(value, scopes, noClassProps);
        }
        return;
      }
      case "CallExpression": {
        const name = callName(node);
        const args = nodeArgs(node);
        if (name === "cn") {
          for (const arg of args) {
            checkValue(state, fctx, arg, scopes);
          }
          return;
        }
        if (name === "cva") {
          for (const value of cvaValues(node)) {
            checkValue(state, fctx, value, scopes);
          }
          return;
        }
        if (name === "useTokenColor" || name === "useResolveClassNames") {
          const [first] = args;
          if (first) {
            checkValue(state, fctx, first, scopes);
          }
          return;
        }
        if (name === "withUniwind") {
          for (const [i, arg] of args.entries()) {
            walk(arg, scopes, noClassProps || i === 1);
          }
          return;
        }
        break;
      }
      case "ObjectExpression":
        if (!noClassProps) {
          for (const prop of arr(node.properties)) {
            if (!isNode(prop)) {
              continue;
            }
            if (prop.type === "Property") {
              const key = propertyKeyName(prop);
              const value = obj(prop.value);
              if (key !== undefined && isClassAttr(key) && value) {
                checkValue(state, fctx, value, scopes);
                continue;
              }
              if (value) {
                walk(value, scopes, noClassProps);
              }
              if (prop.computed === true) {
                const keyNode = obj(prop.key);
                if (keyNode) {
                  walk(keyNode, scopes, noClassProps);
                }
              }
            } else {
              walk(prop, scopes, noClassProps);
            }
          }
          return;
        }
        break;

      case "VariableDeclaration": {
        const kind = typeof node.kind === "string" ? node.kind : "let";
        const scope = scopes.at(-1);
        if (scope) {
          for (const d of arr(node.declarations)) {
            if (isNode(d)) {
              registerDeclarator(d, kind, scope);
            }
          }
        }
        break;
      }
      default:
        break;
    }
    if (FUNCTION_TYPES.has(node.type)) {
      const scope: Scope = new Map();
      for (const p of arr(node.params)) {
        if (isNode(p)) {
          bindPattern(p, scope);
        }
      }
      const body = obj(node.body);
      hoistFunctions(body, scope);
      for (const child of childNodes(node)) {
        walk(child, [...scopes, scope], noClassProps);
      }
      return;
    }
    if (isScopeNode(node.type)) {
      const scope: Scope = new Map();
      hoistFunctions(node, scope);
      for (const child of childNodes(node)) {
        walk(child, [...scopes, scope], noClassProps);
      }
      return;
    }
    for (const child of childNodes(node)) {
      walk(child, scopes, noClassProps);
    }
  };
  for (const stmt of arr(fctx.program.body)) {
    if (isNode(stmt)) {
      walk(stmt, [fctx.moduleScope], false);
    }
  }
}

function* colorScanDirs(root: string): Generator<string> {
  const src = join(root, "packages", "ui", "src");
  if (existsSync(src) && statSync(src).isDirectory()) {
    yield src;
  }
}

function newState(root: string): ScanState {
  return {
    root,
    purpose: "classes",
    violations: [],
    occurrences: [],
    files: new Map(),
    seenLiterals: new Set(),
    resolving: new Set(),
    moduleCache: new Map(),
    packages: null,
  };
}

function* classFiles(root: string): Generator<string> {
  for (const { dir, shared } of SCAN_DIRS) {
    const abs = join(root, dir);
    if (existsSync(abs)) {
      for (const file of walkFiles(abs, shared)) {
        yield relative(root, file.path).split(sep).join("/");
      }
    }
  }
}

export function scanClasses(
  root: string,
  files?: ReadonlyArray<string>,
): {
  violations: ClassViolation[];
  occurrences: ClassOccurrence[];
} {
  const state = newState(root);
  for (const file of files ?? classFiles(root)) {
    const entry = ensureFile(state, join(root, file), file);
    if (entry !== null) {
      scanNode(state, entry, files !== undefined);
    }
  }
  if (files !== undefined) {
    return { violations: state.violations, occurrences: state.occurrences };
  }
  for (const dir of colorScanDirs(root)) {
    for (const file of walkFiles(dir, false)) {
      const rel = relative(root, file.path).split(sep).join("/");
      if (COLOR_EXCLUDED.test(rel)) {
        continue;
      }
      const fctx = ensureFile(state, file.path, rel);
      if (fctx === null) {
        continue;
      }
      collectColorLiterals(fctx.program, fctx.source, rel, state.violations);
    }
  }
  return { violations: state.violations, occurrences: state.occurrences };
}

export function checkClassnames(root: string): ClassViolation[] {
  return scanClasses(root).violations;
}

export async function main(): Promise<number> {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const { violations, occurrences } = scanClasses(root);
  const { violations: sourceViolations, data } = await loadPlatforms(root);
  const all = [
    ...violations,
    ...sourceViolations,
    ...checkOccurrences(data, occurrences),
    ...checkExactClasses(data),
  ].toSorted((a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.col - b.col);
  for (const v of all) {
    console.log(`${v.file}:${v.line}:${v.col}  ${v.className}  ${v.reason}`);
  }
  if (all.length > 0) {
    console.log(`\n${all.length} class-name violation(s)`);
    return 1;
  }
  console.log("class-name check passed");
  return 0;
}

if (import.meta.main) {
  process.exit(await main());
}
