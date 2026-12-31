import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { parseSync, Visitor } from "oxc-parser";
import type { Argument, CallExpression, Program } from "oxc-parser";

import { core } from "../packages/ui-tokens/src/build";
import { colorStem } from "../packages/ui-tokens/src/emit/shared";
import { scanClasses } from "./check-classnames";
import { exportedComponents } from "./check-gallery";
import { checkGroundTruth, splitVariants, utilityFamily } from "./class-ground-truth";
import type { Component } from "./component-registry";
import { components, legacy, providers, slug } from "./component-registry";
import { collectSpecimens, statesOnPlatform } from "./gen-gallery";
import type { SpecimenRecord } from "./gen-gallery";

const registry = "tools/component-registry.ts";
const barrel = "packages/ui/src/index.ts";
const manifest = "packages/ui/package.json";

const stem = (name: string): string => `packages/ui/src/components/${slug(name)}`;

function entryFiles(
  root: string,
  shared: string,
): { web: string; native: string; sources: string[] } {
  const base = shared.replace(/\.tsx?$/, "");
  const resolve = (suffixes: string[]) => {
    for (const suffix of suffixes) {
      for (const ext of ["tsx", "ts"]) {
        const file = `${base}.${suffix}.${ext}`;
        if (existsSync(join(root, file))) {
          return file;
        }
      }
    }
    return shared;
  };
  const web = resolve(["web"]);
  const native = resolve(["native"]);
  return {
    web,
    native,
    sources: [
      ...new Set([web, resolve(["ios", "native"]), resolve(["android", "native"]), native]),
    ],
  };
}

function parse(file: string, text: string): Program {
  const { program, errors } = parseSync(file, text);
  const [error] = errors;
  if (error) {
    throw new Error(`${file}: ${error.message}`);
  }
  return program;
}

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
  const subpathModules: Readonly<Record<string, string>> = {
    "./emoji": "emoji/index",
    "./emoji-picker": "emoji/picker",
  };
  for (const key of Object.keys(pkg.exports)) {
    const modulePath = subpathModules[key];
    if (modulePath !== undefined) {
      const web = {
        types: `./dist/web/${modulePath}.d.mts`,
        default: `./dist/web/${modulePath}.mjs`,
      };
      const native = {
        types: `./dist/native/${modulePath}.d.ts`,
        default: `./dist/native/${modulePath}.js`,
      };
      const expected = { browser: web, "react-native": native, default: web };
      if (JSON.stringify(Reflect.get(pkg.exports, key)) !== JSON.stringify(expected)) {
        errors.push(
          `${key}: ${manifest}: missing or incorrect export conditions (types first, web default)`,
        );
      }
      if (!existsSync(join(root, `packages/ui/src/${modulePath}.ts`))) {
        errors.push(`${key}: missing entry packages/ui/src/${modulePath}.ts`);
      }
      continue;
    }
    if (!auxiliary.has(key) && !entries.has(key)) {
      errors.push(`${manifest}: unregistered subpath ${key}`);
    }
  }
  for (const [key, name] of entries) {
    const files =
      key === "."
        ? { web: barrel, native: barrel, sources: [] }
        : entryFiles(root, `${stem(name)}.tsx`);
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

function literal(value: Argument | null): boolean {
  switch (value?.type) {
    case "Literal":
      return true;
    case "ObjectExpression":
      return value.properties.every(
        (prop) => prop.type === "Property" && !prop.computed && literal(prop.value),
      );
    case "ArrayExpression":
      return value.elements.every(literal);
    default:
      return false;
  }
}

async function checkRecipes(root: string, name: string, component: Component): Promise<string[]> {
  const styles = `${stem(name)}.styles.ts`;
  const path = join(root, styles);
  if (!existsSync(path)) {
    return [`${name}: missing slot recipes at ${styles}`];
  }
  const errors: string[] = [];
  const fail = (reason: string) => {
    errors.push(`${name}: ${styles}: ${reason}`);
  };
  const source = readFileSync(path, "utf8");
  const program = parse(styles, source);
  const required = new Map(
    Object.keys(component.parts).map((part) => [
      part.charAt(0).toLowerCase() + part.slice(1),
      part,
    ]),
  );
  const calls: CallExpression[] = [];
  const imports = new Set<string>();
  for (const node of program.body) {
    if (node.type === "ImportDeclaration" && node.source.value === "class-variance-authority") {
      for (const spec of node.specifiers) {
        if (
          spec.type === "ImportSpecifier" &&
          spec.imported.type === "Identifier" &&
          spec.imported.name === "cva"
        ) {
          imports.add(spec.local.name);
        }
      }
    }
    if (
      node.type !== "ExportNamedDeclaration" ||
      node.declaration?.type !== "VariableDeclaration" ||
      node.declaration.kind !== "const"
    ) {
      continue;
    }
    for (const { id, init } of node.declaration.declarations) {
      if (
        id.type !== "Identifier" ||
        init?.type !== "CallExpression" ||
        init.callee.type !== "Identifier" ||
        init.callee.name !== "cva"
      ) {
        continue;
      }
      calls.push(init);
      if (!required.delete(id.name)) {
        fail(`unexpected slot recipe ${id.name}`);
      }
      const [, config] = init.arguments;
      if (!init.arguments.every(literal) || (config && config.type !== "ObjectExpression")) {
        fail(`${id.name}: use a literal cva config`);
      }
    }
  }
  if (!imports.has("cva")) {
    fail("import cva from class-variance-authority");
  }
  for (const part of required.values()) {
    fail(`missing ${part} slot recipe`);
  }
  new Visitor({
    CallExpression(node) {
      const { callee } = node;
      const recipe =
        callee.type === "Identifier"
          ? imports.has(callee.name)
          : callee.type === "MemberExpression" &&
            callee.property.type === "Identifier" &&
            callee.property.name === "cva";
      if (recipe && !calls.includes(node)) {
        fail("extra cva call outside exported slot recipes");
      }
    },
    Property({ key, value }) {
      const field =
        key.type === "Identifier" ? key.name : key.type === "Literal" ? key.value : undefined;
      if (
        (field === "variants" && value.type !== "ObjectExpression") ||
        (field === "compoundVariants" && value.type !== "ArrayExpression")
      ) {
        fail("use literal variant maps in slot recipes");
      }
    },
  }).visit(program);

  const { contrast } = component;
  const { sources } = entryFiles(root, `${stem(name)}.tsx`);
  const { occurrences, violations } = scanClasses(root, [styles, ...sources]);
  const classes = new Set(occurrences.map((item) => splitVariants(item.className).utility));
  if (contrast.length === 0) {
    fail("missing contrast pairs");
  }
  const covered = new Set<string>();
  for (const [fg, bg] of contrast) {
    covered.add(`text-${colorStem(fg)}`);
    covered.add(`bg-${colorStem(bg)}`);
    if (
      !core.contrast.some(([a, b]) => a === fg && b === bg) ||
      !classes.has(`text-${colorStem(fg)}`) ||
      !classes.has(`bg-${colorStem(bg)}`)
    ) {
      fail(`contrast pair ${fg} on ${bg} absent from recipe or token checks`);
    }
  }
  for (const utility of classes) {
    if (
      /^(text|bg)-/.test(utility) &&
      utilityFamily(utility) === "color" &&
      !covered.has(utility)
    ) {
      fail(`missing contrast pair for ${utility}`);
    }
  }
  const lineStarts = [0, ...Array.from(source.matchAll(/\n/g), (match) => match.index + 1)];
  for (const { file, className, line, col } of occurrences) {
    const { utility } = splitVariants(className);
    const start = lineStarts[line - 1];
    const offset = start === undefined ? undefined : start + col - 1;
    if (
      file !== styles ||
      offset === undefined ||
      !calls.some((call) => call.start <= offset && offset < call.end)
    ) {
      errors.push(`${name}: ${file}:${line}: ${className} outside slot recipe`);
    } else if (
      /^-?(?:(?:min-|max-)?[hw]|size|gap(?:-[xy])?|[pm][tbxyse]?|inset(?:-[sexy])?|top|bottom|duration)-(?:[1-9]\d*|0\.\d+|px)/.test(
        utility,
      )
    ) {
      fail(`raw value ${className}`);
    }
  }
  for (const v of [...violations, ...(await checkGroundTruth(root, occurrences))]) {
    errors.push(`${name}: ${v.file}:${v.line}: ${v.className} ${v.reason}`);
  }
  return errors;
}

function evidence(
  root: string,
  name: string,
  component: Component,
  specimen: SpecimenRecord | undefined,
): string[] {
  const errors: string[] = [];
  const prefix = stem(name);
  const files = [
    `${prefix}.types.ts`,
    `${prefix}.web.test.tsx`,
    `${prefix}.native.test.tsx`,
    `${prefix}.types.test.ts`,
    `tests/consumer/vite/src/${slug(name)}.tsx`,
    `tests/consumer/vite/${slug(name)}.html`,
    `docs/components/${slug(name)}.mdx`,
  ];
  if (
    !existsSync(join(root, "CHANGELOG.md")) ||
    !new RegExp(`\\b${name}\\b`).test(readFileSync(join(root, "CHANGELOG.md"), "utf8"))
  ) {
    errors.push(`${name}: CHANGELOG.md: missing release note`);
  }
  if (!specimen || specimen.file !== `${prefix}.specimen.tsx`) {
    errors.push(`${name}: ${prefix}.specimen.tsx: missing specimen`);
  } else {
    const references = new Set([
      ...Object.values(component.specimens),
      ...Object.values(component.parts).flatMap((part) => Object.values(part.states)),
    ]);
    for (const platform of ["web", "ios", "android"]) {
      const actual = statesOnPlatform(specimen, platform);
      for (const state of references) {
        if (!actual.includes(state)) {
          errors.push(`${name}: ${specimen.file}: missing ${platform} state ${state}`);
        }
      }
      for (const state of actual) {
        for (const theme of ["light", "dark"]) {
          const folder =
            platform === "web" ? "__screenshots__/gallery.spec.ts" : `native/${platform}`;
          const file = `tests/visual/${folder}/gallery-${specimen.group}-${name}-${state}-${platform === "web" ? "375" : platform}-${theme}.png`;
          files.push(file);
        }
      }
    }
  }
  for (const file of files) {
    if (!statSync(join(root, file), { throwIfNoEntry: false })?.isFile()) {
      errors.push(`${name}: ${file}: missing evidence`);
    }
  }
  return errors;
}

type Provider = (typeof providers)[number];

function imports(program: Program, source: string, name: string): boolean {
  return program.body.some(
    (node) =>
      node.type === "ImportDeclaration" &&
      node.source.value === source &&
      node.specifiers.some(
        (spec) =>
          spec.type === "ImportSpecifier" &&
          spec.imported.type === "Identifier" &&
          spec.imported.name === name &&
          spec.local.name === name,
      ),
  );
}

function contextOnly(program: Program, name: Provider, context: string | undefined): boolean {
  const exported = program.body.find(
    (node) =>
      node.type === "ExportNamedDeclaration" &&
      node.declaration?.type === "FunctionDeclaration" &&
      node.declaration.id?.name === name,
  );
  if (
    exported?.type !== "ExportNamedDeclaration" ||
    exported.declaration?.type !== "FunctionDeclaration"
  ) {
    return false;
  }
  const [props] = exported.declaration.params;
  const block = exported.declaration.body;
  if (
    props?.type !== "ObjectPattern" ||
    !props.properties.some(
      (prop) =>
        prop.type === "Property" &&
        prop.shorthand &&
        prop.value.type === "Identifier" &&
        prop.value.name === "children",
    ) ||
    !block ||
    block.body.at(-1)?.type !== "ReturnStatement" ||
    (context === undefined && block.body.length !== 1)
  ) {
    return false;
  }
  // The only use of the binding must be the returned child. This also rules out
  // reassignment, destructuring into it, and shadowing it with a rendered control.
  let references = 0;
  let returns = 0;
  let valid = false;
  // Outside the JSX tag the imported context can only be read with use(), never rebound.
  const reads = new Set<number>();
  let shadowed = false;
  new Visitor({
    CallExpression({ callee, arguments: [input] }) {
      if (callee.type === "Identifier" && callee.name === "use" && input) {
        reads.add(input.start);
      }
    },
    Identifier(node) {
      if (node.name === context && !reads.has(node.start)) {
        shadowed = true;
      }
      if (node.name === "children" && node.start >= block.start) {
        references += 1;
      }
    },
    ReturnStatement(node) {
      const argument =
        node.argument?.type === "ParenthesizedExpression"
          ? node.argument.expression
          : node.argument;
      returns += 1;
      if (context === undefined) {
        valid = argument?.type === "Identifier" && argument.name === "children";
        return;
      }
      if (argument?.type !== "JSXElement") {
        return;
      }
      const content = argument.children.filter(
        (child) => child.type !== "JSXText" || child.value.trim() !== "",
      );
      const [child] = content;
      if (
        content.length !== 1 ||
        child?.type !== "JSXExpressionContainer" ||
        child.expression.type !== "Identifier" ||
        child.expression.name !== "children"
      ) {
        return;
      }
      const { name: tag, attributes } = argument.openingElement;
      const [value] = attributes;
      valid =
        tag.type === "JSXIdentifier" &&
        tag.name === context &&
        attributes.length === 1 &&
        value?.type === "JSXAttribute" &&
        value.name.name === "value";
    },
  }).visit({ ...program, body: [exported] });
  return valid && !shadowed && returns === 1 && references === 1;
}

function containsPath(value: Argument | undefined, path: string[]): boolean {
  if (value?.type === "ParenthesizedExpression") {
    return containsPath(value.expression, path);
  }
  if (value?.type !== "JSXElement") {
    return false;
  }
  const { name } = value.openingElement;
  const rest = name.type === "JSXIdentifier" && name.name === path[0] ? path.slice(1) : path;
  return (
    rest.length === 0 ||
    value.children.some((child) => child.type === "JSXElement" && containsPath(child, rest))
  );
}

function proofBody(program: Program, title: string): Program["body"] {
  let body: Program["body"] = [];
  new Visitor({
    CallExpression({ callee, arguments: [label, proof] }) {
      if (
        callee.type === "Identifier" &&
        callee.name === "it" &&
        label?.type === "Literal" &&
        label.value === title &&
        proof?.type === "ArrowFunctionExpression" &&
        proof.body.type === "BlockStatement"
      ) {
        ({ body } = proof.body);
      }
    },
  }).visit(program);
  return body;
}

function pathOf(node: Argument | undefined): string {
  if (node?.type === "MemberExpression") {
    const key = node.property;
    return `${pathOf(node.object)}.${key.type === "Literal" ? String(key.value) : key.type === "Identifier" ? key.name : ""}`;
  }
  return node?.type === "Identifier" ? node.name : "";
}

// Only follow calls executed by the proof, including case loops and dispatched events in act.
function* proofCalls(
  body: Program["body"],
): Generator<{ call: CallExpression; binding: string | undefined }> {
  for (const statement of body) {
    if (statement.type === "ForOfStatement" && statement.body.type === "BlockStatement") {
      yield* proofCalls(statement.body.body);
    }
    const declaration =
      statement.type === "VariableDeclaration" ? statement.declarations[0] : undefined;
    const value =
      statement.type === "ExpressionStatement" ? statement.expression : declaration?.init;
    const call = value?.type === "AwaitExpression" ? value.argument : value;
    if (call?.type !== "CallExpression") {
      continue;
    }
    const [input] = call.arguments;
    if (
      pathOf(call.callee) === "act" &&
      input?.type === "ArrowFunctionExpression" &&
      input.body.type === "BlockStatement"
    ) {
      yield* proofCalls(input.body.body);
    } else {
      yield {
        call,
        binding: declaration?.id.type === "Identifier" ? declaration.id.name : undefined,
      };
    }
  }
}

function measuresPadding(program: Program, body: Program["body"], helper: string): boolean {
  const helpers = [...program.body, ...body].filter(
    (node) =>
      (node.type === "FunctionDeclaration" && node.id?.name === helper) ||
      (node.type === "VariableDeclaration" &&
        node.declarations.some(({ id }) => id.type === "Identifier" && id.name === helper)),
  );
  let readsHost = false;
  let readsStyle = false;
  let readsBottom = false;
  new Visitor({
    CallExpression({ callee }) {
      readsHost ||= pathOf(callee) === "screen.getByTestId";
      readsStyle ||= ["getComputedStyle", "StyleSheet.flatten"].includes(pathOf(callee));
    },
    MemberExpression(node) {
      readsHost ||= pathOf(node).endsWith(".props.contentContainerStyle");
      readsBottom ||= pathOf(node).endsWith(".paddingBottom");
    },
  }).visit({ ...program, body: helpers });
  return readsHost && readsStyle && readsBottom;
}

// Only a render executed by the test counts, not JSX in an unused fixture or closure.
function hasBehavior(program: Program, title: string, provider: Provider, file: string): boolean {
  const helpers = new Set<string>();
  const body = proofBody(program, title);
  const gesture = provider === "GestureBoundary";
  const list = file.startsWith("primitives/list.");
  const consumers = gesture
    ? ([
        ["../components/chip-row", "ChipRow"],
        ["../primitives/slider", "Slider"],
        ["../primitives/audio", "Audio"],
      ] as const)
    : list
      ? ([["./list", "List"]] as const)
      : ([["./scroll-view", "ScrollView"]] as const);
  if (
    !consumers.every(([source, name]) => imports(program, source, name)) ||
    (gesture && !imports(program, "react-native-gesture-handler", "GestureDetector"))
  ) {
    return false;
  }
  const mounts = (input: Argument | undefined): boolean =>
    consumers.every(([, consumer]) =>
      containsPath(
        input,
        gesture ? ["GestureDetector", "GestureDetector", provider, consumer] : [provider, consumer],
      ),
    );
  const mount = body.findIndex((statement) => {
    const declaration =
      statement.type === "VariableDeclaration" ? statement.declarations[0] : undefined;
    const value =
      statement.type === "ExpressionStatement" ? statement.expression : declaration?.init;
    if (
      declaration?.id.type === "Identifier" &&
      value?.type === "ArrowFunctionExpression" &&
      value.body.type !== "BlockStatement" &&
      mounts(value.body)
    ) {
      helpers.add(declaration.id.name);
    }
    const call = value?.type === "AwaitExpression" ? value.argument : value;
    if (
      call?.type !== "CallExpression" ||
      call.callee.type !== "Identifier" ||
      call.callee.name !== "render"
    ) {
      return false;
    }
    const [input] = call.arguments;
    return (
      mounts(input) ||
      (input?.type === "CallExpression" &&
        input.callee.type === "Identifier" &&
        helpers.has(input.callee.name))
    );
  });
  if (mount === -1) {
    return false;
  }
  const host = gesture ? "gesture" : list && file.endsWith(".web.test.tsx") ? "window" : "padding";
  return checksHost(program, body.slice(mount + 1), host);
}

function numericProp(input: Argument | undefined, name: string): number | undefined {
  if (input?.type === "ObjectExpression") {
    for (const prop of input.properties) {
      if (
        prop.type === "Property" &&
        prop.key.type === "Identifier" &&
        prop.key.name === name &&
        prop.value.type === "Literal" &&
        typeof prop.value.value === "number"
      ) {
        return prop.value.value;
      }
    }
  }
  return undefined;
}

function checksHost(
  program: Program,
  body: Program["body"],
  host: "gesture" | "window" | "padding",
): boolean {
  let detector: string | undefined;
  let blocker: string | undefined;
  let released: number | undefined;
  let counted: string | undefined;
  let padded = false;
  for (const { call, binding } of proofCalls(body)) {
    const {
      callee,
      arguments: [expected, kind],
    } = call;
    if (
      binding &&
      pathOf(callee) === "attached" &&
      kind?.type === "Literal" &&
      kind.value === "PanGestureHandler"
    ) {
      detector = binding;
    }
    if (blocker && pathOf(callee) === `${blocker}.events.end`) {
      released = numericProp(expected, "x");
      continue;
    }
    if (
      callee.type !== "MemberExpression" ||
      callee.property.type !== "Identifier" ||
      callee.object.type !== "CallExpression" ||
      callee.object.callee.type !== "Identifier" ||
      callee.object.callee.name !== "expect"
    ) {
      continue;
    }
    const [observed] = callee.object.arguments;
    const matcher = callee.property.name;
    if (host === "gesture") {
      // Match the released position and count on the same callback, after dispatching
      // through the detector whose relation was checked.
      if (
        released !== undefined &&
        observed?.type === "Identifier" &&
        expected?.type === "Literal"
      ) {
        if (matcher === "toHaveBeenCalledTimes" && expected.value === 1) {
          counted = observed.name;
        }
        if (
          matcher === "toHaveBeenCalledWith" &&
          observed.name === counted &&
          expected.value === released
        ) {
          return true;
        }
      }
      if (
        detector &&
        matcher === "toStrictEqual" &&
        pathOf(observed) === `${detector}.gesture.gestureRelations.blocksHandlers` &&
        expected?.type === "ArrayExpression" &&
        expected.elements.length === 2 &&
        expected.elements.every((tag) => tag && pathOf(tag).endsWith(".handlerTag"))
      ) {
        blocker = detector;
      }
    } else if (host === "window") {
      // The window list uses a controlled Legend stand-in. Require both the padding passed
      // to Legend and the window movement that keeps the anchor after the prepend.
      padded ||=
        matcher === "toStrictEqual" &&
        pathOf(observed).endsWith(".contentContainerStyle") &&
        numericProp(expected, "paddingBottom") === 40;
      if (
        padded &&
        matcher === "toBe" &&
        pathOf(observed) === "globalThis.scrollY" &&
        expected?.type === "Literal" &&
        expected.value === 80
      ) {
        return true;
      }
    } else if (
      matcher === "toBe" &&
      observed?.type === "CallExpression" &&
      observed.callee.type === "Identifier" &&
      measuresPadding(program, body, observed.callee.name)
    ) {
      return true;
    }
  }
  return false;
}

function definesContext(program: Program, context: string): boolean {
  return (
    imports(program, "react", "createContext") &&
    program.body.some(
      (node) =>
        node.type === "ExportNamedDeclaration" &&
        node.declaration?.type === "VariableDeclaration" &&
        node.declaration.declarations.some(
          ({ id, init }) =>
            id.type === "Identifier" &&
            id.name === context &&
            init?.type === "CallExpression" &&
            init.callee.type === "Identifier" &&
            init.callee.name === "createContext",
        ),
    )
  );
}

function checkProvider(root: string, index: Program, name: Provider): string[] {
  const errors: string[] = [];
  const scroll = name === "ScrollInset";
  const module = scroll ? "scroll/scroll-inset" : "gestures/gesture-boundary";
  const context = scroll ? "ScrollInsetContext" : "GestureContext";
  const contextModule = scroll ? "scroll-context" : "gesture-context";
  const src = join(root, "packages/ui/src");
  const read = (file: string): Program => {
    const path = join(src, file);
    return parse(path, existsSync(path) ? readFileSync(path, "utf8") : "");
  };
  if (
    !index.body.some(
      (node) =>
        node.type === "ExportNamedDeclaration" &&
        node.source?.value === `./${module}` &&
        node.specifiers.some(
          (spec) =>
            spec.local.type === "Identifier" &&
            spec.local.name === name &&
            spec.exported.type === "Identifier" &&
            spec.exported.name === name,
        ),
    )
  ) {
    errors.push(`${name}: provider must be exported directly from ${module}`);
  }
  const definitions = entryFiles(
    src,
    scroll ? "scroll/scroll-context.ts" : "gestures/gesture-context.ts",
  );
  for (const file of definitions.sources) {
    if (!definesContext(read(file), context)) {
      errors.push(`${name}: ${file}: missing React context ${context}`);
    }
  }
  const { web, sources } = entryFiles(src, `${module}.tsx`);
  for (const file of sources) {
    const program = read(file);
    const inert = !scroll && file === web;
    if (
      (!inert && !imports(program, `./${contextModule}`, context)) ||
      !contextOnly(program, name, inert ? undefined : context)
    ) {
      errors.push(`${name}: ${file}: expected context-only output`);
    }
  }
  const tests = scroll
    ? ["web", "native"].flatMap(
        (host) =>
          [
            [`primitives/scroll-view.${host}.test.tsx`, "only the outer vertical host pays"],
            [`primitives/list.${host}.test.tsx`, "changes clearance without moving the anchor"],
          ] as const,
      )
    : ([[`${module}.native.test.tsx`, "only the claimed drag wins"]] as const);
  for (const [file, title] of tests) {
    const proof = read(file);
    const testing = file.endsWith(".web.test.tsx")
      ? "@testing-library/react"
      : "@testing-library/react-native";
    if (
      !imports(proof, testing, "render") ||
      !imports(proof, scroll ? "../scroll/scroll-inset" : "./gesture-boundary", name) ||
      !hasBehavior(proof, title, name, file)
    ) {
      errors.push(`${name}: ${file}: missing behavioral evidence: ${title}`);
    }
  }
  return errors;
}

export async function checkConformance(
  root: string,
  v1: ReadonlyArray<string>,
  registered: typeof components,
  base: ReadonlySet<string>,
  hostless: ReadonlyArray<Provider> = providers,
): Promise<string[]> {
  const index = parse(barrel, readFileSync(join(root, barrel), "utf8"));
  const exports = exportedComponents(join(root, barrel), index);
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const name of hostless) {
    errors.push(...checkProvider(root, index, name));
    seen.add(name);
  }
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
    if (!component.apg.trim() || !component.behaviour.trim()) {
      errors.push(`${name}: ${registry}: missing APG pattern or behaviour base`);
    }
    errors.push(...(await checkRecipes(root, name, component)));
    const specimen = specimens.find((item) => item.component === name);
    errors.push(...evidence(root, name, component, specimen));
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
    `Conformance passed for ${legacy.length} legacy, ${providers.length} providers and ${Object.keys(components).length} registered components`,
  );
}
