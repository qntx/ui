import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { Visitor } from "oxc-parser";
import type { CallExpression, Statement } from "oxc-parser";
import { PNG } from "pngjs";

import { walkAst, isAstNode } from "./ast";
import { exportedComponents } from "./check-gallery";
import type { Component } from "./component-registry";
import { components, legacy, slug } from "./component-registry";
import { parse, stem, checkSource, entryFiles } from "./component-source";
import { collectSpecimens, statesOnPlatform } from "./gen-gallery";
import type { SpecimenRecord } from "./gen-gallery";

const registry = "tools/component-registry.ts";
const barrel = "packages/ui/src/index.ts";
const manifest = "packages/ui/package.json";

export function legacyCeiling(root: string): Set<string> {
  const git = (...args: string[]) =>
    execFileSync("git", args, {
      cwd: root,
      encoding: "utf8",
      stdio: "pipe",
      timeout: 10_000,
    });
  try {
    const base = git("merge-base", "HEAD", "origin/main").trim();
    if (!git("ls-tree", "--name-only", base, "--", registry).trim()) {
      return exportedComponents(barrel, git("show", `${base}:${barrel}`));
    }
    const { body } = parse(registry, git("show", `${base}:${registry}`));
    for (const node of body) {
      if (
        node.type !== "ExportNamedDeclaration" ||
        node.declaration?.type !== "VariableDeclaration"
      ) {
        continue;
      }
      for (const { id, init } of node.declaration.declarations) {
        if (id.type !== "Identifier" || id.name !== "legacy" || init?.type !== "ArrayExpression") {
          continue;
        }
        return new Set(
          init.elements.map((el) => {
            if (el?.type !== "Literal" || typeof el.value !== "string") {
              throw new Error("expected literal legacy names");
            }
            return el.value;
          }),
        );
      }
    }
    throw new Error("missing literal legacy list");
  } catch (error) {
    throw new Error(`${registry}: cannot read legacy components at merge base with origin/main`, {
      cause: error,
    });
  }
}

const output = (file: string) => file.slice("packages/ui/src/".length).replace(/\.tsx?$/, "");

function packageEntries(root: string, names: Set<string>): string[] {
  const pkg: unknown = JSON.parse(readFileSync(join(root, manifest), "utf8"));
  if (
    !pkg ||
    typeof pkg !== "object" ||
    !("exports" in pkg) ||
    !pkg.exports ||
    typeof pkg.exports !== "object"
  ) {
    return [`${manifest}: missing exports map`];
  }
  const errors: string[] = [];
  const entries = new Map([[".", "index"]]);
  for (const name of names) {
    entries.set(`./${slug(name)}`, name);
  }
  const auxiliary = new Set([
    "./gallery",
    "./testing/*",
    "./web.css",
    "./native.css",
    "./package.json",
  ]);
  for (const key of Object.keys(pkg.exports)) {
    if (!auxiliary.has(key) && !entries.has(key)) {
      errors.push(`${manifest}: unregistered subpath ${key}`);
    }
  }
  for (const [key, name] of entries) {
    const files =
      key === "." ? { web: barrel, native: barrel, sources: [] } : entryFiles(root, name);
    const webFile = output(files.web);
    const nativeFile = output(files.native);
    const web = { types: `./dist/web/${webFile}.d.mts`, default: `./dist/web/${webFile}.mjs` };
    const native = {
      types: `./dist/native/${nativeFile}.d.ts`,
      default: `./dist/native/${nativeFile}.js`,
    };
    const expected = { browser: web, "react-native": native, default: web };
    if (JSON.stringify(Reflect.get(pkg.exports, key)) !== JSON.stringify(expected)) {
      errors.push(
        `${name}: ${manifest}: missing or incorrect export conditions for ${key} (types first, web default)`,
      );
    }
    for (const source of files.sources) {
      const path = join(root, source);
      if (!existsSync(path)) {
        errors.push(`${name}: missing entry ${source}`);
        continue;
      }
      const exported = exportedComponents(path);
      if (!exported.has(name)) {
        errors.push(`${name}: missing named export in ${source}`);
      }
      for (const other of exported) {
        if (other !== name) {
          errors.push(`${name}: ${source}: unrelated subpath export ${other}`);
        }
      }
    }
  }
  return errors;
}

function caseKind(call: CallExpression): string | undefined {
  let target = call.callee;
  if (
    target.type === "CallExpression" &&
    target.callee.type === "MemberExpression" &&
    target.callee.property.type === "Identifier" &&
    target.callee.property.name === "each"
  ) {
    const [table] = target.arguments;
    if (table?.type === "ArrayExpression" && table.elements.length === 0) {
      return undefined;
    }
    target = target.callee.object;
  }
  if (
    target.type === "MemberExpression" &&
    target.property.type === "Identifier" &&
    target.property.name === "concurrent"
  ) {
    target = target.object;
  }
  return target.type === "Identifier" ? target.name : undefined;
}

function testCase(
  statements: ReadonlyArray<Statement>,
  name: string,
  platform: "web" | "native" | "types",
): boolean {
  for (const node of statements) {
    if (node.type !== "ExpressionStatement" || node.expression.type !== "CallExpression") {
      continue;
    }
    const kind = caseKind(node.expression);
    const [, body] = node.expression.arguments;
    if (body?.type !== "ArrowFunctionExpression" && body?.type !== "FunctionExpression") {
      continue;
    }
    if (kind === "describe" || kind === "suite") {
      if (body.body?.type === "BlockStatement" && testCase(body.body.body, name, platform)) {
        return true;
      }
      continue;
    }
    if (kind !== "test" && kind !== "it") {
      continue;
    }
    const calls = new Set<string>();
    let exercised = false;
    walkAst(body, (child) => {
      if (child.type !== "CallExpression" || !isAstNode(child["callee"])) {
        return;
      }
      const fn = child["callee"];
      const id = fn.type === "MemberExpression" ? fn["property"] : fn;
      if (isAstNode(id) && typeof id.name === "string") {
        calls.add(id.name);
        if (id.name === "render" || id.name === "toMatchTypeOf" || id.name === "toEqualTypeOf") {
          walkAst(child, (ref) => {
            if (platform === "types" && ref.type === "TSTypeReference") {
              const type = ref["typeName"];
              if (
                isAstNode(type) &&
                typeof type.name === "string" &&
                type.name.startsWith(name) &&
                type.name.endsWith("Props")
              ) {
                exercised = true;
              }
            } else if (platform !== "types" && ref.type === "JSXIdentifier" && ref.name === name) {
              exercised = true;
            }
          });
        }
      }
    });
    if (!exercised) {
      continue;
    }
    if (
      platform === "types"
        ? calls.has("expectTypeOf")
        : calls.has("expect") &&
          calls.has("render") &&
          (platform === "web" ? calls.has("keyboard") || calls.has("keyDown") : calls.has("press"))
    ) {
      return true;
    }
  }
  return false;
}

async function evidence(
  root: string,
  name: string,
  component: Component,
  specimen: SpecimenRecord | undefined,
): Promise<string[]> {
  const errors: string[] = [];
  const fail = (file: string, rule: string) => {
    errors.push(`${name}: ${file}: ${rule}`);
  };
  const read = (file: string) => {
    const path = join(root, file);
    if (!existsSync(path)) {
      fail(file, "missing evidence");
      return "";
    }
    return readFileSync(path, "utf8");
  };
  const prefix = stem(name);
  const page = `docs/components/${slug(name)}.mdx`;
  const docs = read(page);
  errors.push(...(await checkSource(root, name, component, docs, read)));
  for (const word of [name, component.apg, component.behaviour]) {
    if (!word.trim() || !docs.includes(word)) {
      fail(page, `document component, behaviour and APG pattern (${word})`);
    }
  }
  if (!new RegExp(`\\b${name}\\b`).test(read("CHANGELOG.md"))) {
    fail("CHANGELOG.md", "missing release note");
  }
  for (const platform of ["web", "native", "types"] as const) {
    const file = `${prefix}.${platform}.test.${platform === "types" ? "ts" : "tsx"}`;
    const text = read(file);
    const program = parse(file, text);
    const path = `./${slug(name)}${platform === "types" ? ".types" : ""}`;
    if (
      !program.body.some(
        (node) => node.type === "ImportDeclaration" && node.source.value === path,
      ) ||
      !testCase(program.body, name, platform) ||
      (platform === "types" && !text.includes("@ts-expect-error"))
    ) {
      fail(file, "missing interaction or type case");
    }
  }
  const consumer = `tests/consumer/vite/src/${slug(name)}.tsx`;
  const html = `tests/consumer/vite/${slug(name)}.html`;
  if (!read(html).includes(`/src/${slug(name)}.tsx`)) {
    fail(html, "missing isolated entry script");
  }
  const app = parse(consumer, read(consumer));
  let rendered = false;
  new Visitor({
    JSXOpeningElement(node) {
      const tag = node.name.type === "JSXMemberExpression" ? node.name.object : node.name;
      if (tag.type === "JSXIdentifier" && tag.name === name) {
        rendered = true;
      }
    },
  }).visit(app);
  if (
    !rendered ||
    !app.body.some(
      (node) =>
        node.type === "ImportDeclaration" &&
        node.source.value === `@qntx/ui/${slug(name)}` &&
        node.specifiers.some((spec) => spec.local.name === name),
    )
  ) {
    fail(consumer, "render the packed component");
  }
  if (!specimen || specimen.file !== `${prefix}.specimen.tsx`) {
    fail(`${prefix}.specimen.tsx`, "missing specimen");
    return errors;
  }
  const references = new Set([
    ...Object.values(component.specimens),
    ...Object.values(component.parts).flatMap((part) => Object.values(part.states)),
  ]);
  for (const platform of ["web", "ios", "android"]) {
    const actual = statesOnPlatform(specimen, platform);
    for (const state of references) {
      if (!actual.includes(state)) {
        fail(specimen.file, `missing ${platform} state ${state}`);
      }
    }
    for (const state of actual) {
      for (const theme of ["light", "dark"]) {
        const folder =
          platform === "web" ? "__screenshots__/gallery.spec.ts" : `native/${platform}`;
        const file = `tests/visual/${folder}/gallery-${specimen.group}-${name}-${state}-${platform === "web" ? "375" : platform}-${theme}.png`;
        if (existsSync(join(root, file))) {
          try {
            const { width, height } = PNG.sync.read(readFileSync(join(root, file)));
            if (width <= 1 || height <= 1) {
              fail(file, "placeholder dimensions for visual baseline");
            }
          } catch (error) {
            fail(file, `invalid visual baseline: ${String(error)}`);
          }
        } else {
          fail(file, "missing visual baseline");
        }
      }
    }
  }
  return errors;
}

export async function checkConformance(
  root: string,
  v1: ReadonlyArray<string>,
  registered: typeof components,
  base: ReadonlySet<string>,
): Promise<string[]> {
  const exports = exportedComponents(join(root, barrel));
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const name of v1) {
    if (seen.has(name)) {
      errors.push(`${name}: duplicate legacy entry in ${registry}`);
    }
    if (!base.has(name)) {
      errors.push(`${name}: legacy additions forbidden in ${registry}`);
    }
    seen.add(name);
  }
  const entries = new Set(Object.keys(registered));
  if (seen.has("Button")) {
    entries.add("Button");
  }
  for (const name of Object.keys(registered)) {
    if (seen.has(name)) {
      errors.push(`${name}: overlapping registration in ${registry}`);
    }
    seen.add(name);
  }
  for (const name of exports) {
    if (!seen.has(name)) {
      errors.push(`${name}: unregistered export in ${barrel}`);
    }
  }
  for (const name of seen) {
    if (!exports.has(name)) {
      errors.push(`${name}: stale entry in ${registry}`);
    }
  }
  if (errors.length > 0) {
    return errors;
  }
  errors.push(...packageEntries(root, entries));
  if (errors.length > 0 || Object.keys(registered).length === 0) {
    return errors;
  }
  const specimens = collectSpecimens(root);
  for (const [name, component] of Object.entries(registered)) {
    const parts = Object.keys(component.parts);
    if (!parts.includes("Root") || parts.some((part) => !/^[A-Z][A-Za-z0-9]*$/.test(part))) {
      errors.push(`${name}: ${registry}: invalid or missing parts`);
      continue;
    }
    const specimen = specimens.find((item) => item.component === name);
    errors.push(...(await evidence(root, name, component, specimen)));
  }
  return errors;
}

if (import.meta.main) {
  const root = join(import.meta.dirname, "..");
  const errors = await checkConformance(root, legacy, components, legacyCeiling(root));
  for (const error of errors) {
    console.error(error);
  }
  if (errors.length > 0) {
    process.exit(1);
  }
  console.log(
    `Conformance passed for ${legacy.length} legacy and ${Object.keys(components).length} registered components`,
  );
}
