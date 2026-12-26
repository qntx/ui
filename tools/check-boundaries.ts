/**
 * Repository boundary rules for packages/ui, packages/ui-tokens and packages/ui-emoji: platform
 * isolation, DOM-free shared/native JSX, platform-pair contracts, primitive ownership, dependency
 * declaration, forbidden package/import escapes, token-purity, emoji-package purity, and the
 * consumer class-merge rule (components and hooks must merge through useCn(), never the imported
 * core cn).
 *
 * A retained UI source may drop direct runtime dependencies on shell-only modules, but may not add
 * any relative to the merge base with origin/main. Compare importer and resolved file per host,
 * including literal lazy imports and re-exports at the facade. Inventory owns the public barrel.
 * Mixed symbols and downstream consumers still need review before removal.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { builtinModules } from "node:module";
import { basename, dirname, join, posix, relative, resolve, sep } from "node:path";

import { parseSync } from "oxc-parser";

import { walkAst } from "./ast.ts";
import type { AstNode } from "./ast.ts";
import { parseBarrel } from "./check-gallery.ts";
import { INVENTORY_PLATFORMS } from "./component-inventory.ts";
import type { InventoryPlatform } from "./component-inventory.ts";
import { moduleSpecifiersInProgram } from "./module-specifiers.ts";
import type { ModuleSpecifierRow } from "./module-specifiers.ts";
import { classifyOutgoing } from "./shell-boundary.ts";

export type Violation = {
  file: string;
  line: number;
  rule: string;
  message: string;
};

const NODE_BUILTINS = new Set(builtinModules.map((name) => name.replace(/^node:/, "")));
const PLATFORM_RE = /\.(web|native|ios|android)\.(ts|tsx)$/;
const SOURCE_RE = /\.(ts|tsx)$/;
const TEST_RE = /(?:\.test\.|\.specimen\.|\/testing\/|\/gallery\/fixtures\/)/;
const UI_ROOT = join("packages", "ui");
const BARREL = "packages/ui/src/index.ts";
const RFC = "docs/rfc/0005-rebuild.md";
const TOKENS_ROOT = join("packages", "ui-tokens");
const EMOJI_ROOT = join("packages", "ui-emoji");

const NATIVE_ONLY = [
  /^react-native($|\/|-)/,
  /^expo($|[-/])/,
  /^@expo\//,
  /^uniwind($|\/)/,
  /^@lodev09\/react-native-true-sheet/,
  /^@react-native-masked-view\//,
];
const WEB_ONLY = [/^react-dom($|\/)/, /^@base-ui\//, /^yet-another-react-lightbox/];

const MATERIAL_OWNERS = [
  "packages/ui/src/components/top-bar.",
  "packages/ui/src/primitives/soft-edge-band.",
  "packages/ui/src/primitives/glass.",
  "packages/ui/src/primitives/glass-surface.",
  "packages/ui/src/primitives/progressive-blur.",
  "packages/ui/src/primitives/blur-target.",
  "packages/ui/src/components/icon-button.",
  "packages/ui/src/components/glass-pill-button.",
  "packages/ui/src/primitives/sheet.",
  "packages/ui/src/primitives/action-sheet.",
];
const MATERIAL_PRIMITIVES = new Set([
  "GlassFade",
  "ProgressiveBlur",
  "SoftEdgeBand",
  "GlassSurface",
  "Glass",
  "BlurTarget",
  "BlurTargetProvider",
  "glassEffect",
]);
const MATERIAL_MODULES = new Set(["expo-blur", "expo-glass-effect"]);

const PRESS_PRIMITIVE_OWNERS = new Set([
  "packages/ui/src/primitives/pressable.native.tsx",
  "packages/ui/src/primitives/pressable-surface.native.tsx",
]);
const PRESS_PRIMITIVE_IMPORTS: Readonly<Record<string, ReadonlySet<string>>> = {
  "react-native": new Set([
    "Pressable",
    "TouchableOpacity",
    "TouchableHighlight",
    "TouchableWithoutFeedback",
    "TouchableNativeFeedback",
  ]),
  "react-native-gesture-handler": new Set([
    "Pressable",
    "LegacyPressable",
    "Touchable",
    "RectButton",
    "BorderlessButton",
    "BaseButton",
    "RawButton",
  ]),
};

const SURFACE_BRANCH = new Set([
  "useFloor",
  "useFloorColor",
  "useCardEdge",
  "useStackFill",
  "useSurfaceLayout",
  "FloorContext",
  "FloorFill",
  "SurfaceLayoutContext",
  "StackFillContext",
  "CardStackFloor",
  "BaseFloor",
  "FlatStack",
  "StackCard",
  "StackCardBody",
]);
const REANIMATED_DEPS_ARGS: Readonly<Record<string, number>> = {
  useAnimatedStyle: 1,
  useAnimatedProps: 1,
  useAnimatedScrollHandler: 1,
  useHandler: 1,
  useAnimatedReaction: 2,
  useEvent: 2,
};
const PLATFORM_PAIR_EXEMPT: ReadonlySet<string> = new Set([
  "packages/ui/src/primitives/interactive.web.ts",
  "packages/ui/src/primitives/menu-items.web.tsx",
  "packages/ui/src/primitives/menu-swift-items.ios.tsx",
]);

function lineOf(source: string, offset: number): number {
  return source.slice(0, offset).split("\n").length;
}

function* walkFiles(dir: string): Generator<string> {
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry === "dist" || entry === "generated") {
      continue;
    }
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      yield* walkFiles(path);
    } else if (SOURCE_RE.test(entry) && !entry.endsWith(".d.ts")) {
      yield path;
    }
  }
}

function packageName(spec: string): string | undefined {
  if (
    spec.startsWith(".") ||
    spec.startsWith("/") ||
    spec.startsWith("node:") ||
    spec.startsWith("bun:")
  ) {
    return undefined;
  }
  const [first, second] = spec.split("/");
  const name = first?.startsWith("@") ? `${first}/${second ?? ""}` : (first ?? "");
  return NODE_BUILTINS.has(name) ? undefined : name;
}

function importedName(specifier: AstNode): string | undefined {
  const imported = specifier["imported"] as AstNode | undefined;
  return typeof imported?.name === "string"
    ? imported.name
    : typeof imported?.value === "string"
      ? imported.value
      : undefined;
}

function platformBase(file: string): { base: string; platform: string; ext: string } | undefined {
  const match = PLATFORM_RE.exec(basename(file));
  if (match === null) {
    return undefined;
  }
  return {
    base: basename(file).slice(0, match.index),
    platform: match[1] ?? "",
    ext: match[2] ?? "",
  };
}

function checkTypesContract(program: AstNode, source: string, rel: string, out: Violation[]): void {
  for (const node of (program["body"] as AstNode[] | undefined) ?? []) {
    if (node.type === "ExportNamedDeclaration" && node["exportKind"] !== "type") {
      const declaration = node["declaration"] as AstNode | undefined;
      if (
        declaration === undefined ||
        !["TSInterfaceDeclaration", "TSTypeAliasDeclaration"].includes(declaration.type)
      ) {
        out.push({
          file: rel,
          line: lineOf(source, node.start ?? 0),
          rule: "types-contract",
          message: "*.types.ts may export only types",
        });
      }
    }
    if (node.type === "ExportAllDeclaration" && node["exportKind"] !== "type") {
      out.push({
        file: rel,
        line: lineOf(source, node.start ?? 0),
        rule: "types-contract",
        message: "*.types.ts may export only types",
      });
    }
    if (node.type === "ExportDefaultDeclaration") {
      out.push({
        file: rel,
        line: lineOf(source, node.start ?? 0),
        rule: "types-contract",
        message: "*.types.ts may export only types",
      });
    }
  }
}

function checkNoDomJsx(program: AstNode, source: string, rel: string, out: Violation[]): void {
  walkAst(program, (node) => {
    if (node.type !== "JSXOpeningElement") {
      return;
    }
    const name = node.name as AstNode | undefined;
    if (
      name?.type === "JSXIdentifier" &&
      typeof name.name === "string" &&
      /^[a-z]/.test(name.name) &&
      !name.name.includes("-")
    ) {
      out.push({
        file: rel,
        line: lineOf(source, name.start ?? node.start ?? 0),
        rule: "no-dom-jsx",
        message: `shared/native file must not use DOM intrinsic <${name.name}>; use primitives`,
      });
    }
  });
}

function checkReanimatedDeps(
  program: AstNode,
  source: string,
  rel: string,
  out: Violation[],
): void {
  walkAst(program, (node) => {
    if (node.type !== "CallExpression") {
      return;
    }
    const callee = node["callee"] as AstNode | undefined;
    const name =
      callee?.type === "Identifier" && typeof callee.name === "string" ? callee.name : "";
    const allowed = REANIMATED_DEPS_ARGS[name];
    const count = ((node["arguments"] as unknown[] | undefined) ?? []).length;
    if (allowed !== undefined && count > allowed) {
      out.push({
        file: rel,
        line: lineOf(source, callee?.start ?? node.start ?? 0),
        rule: "reanimated-native-deps",
        message: `Reanimated ignores dependency arrays on native — remove the extra argument to ${name}()`,
      });
    }
  });
}

function checkSurfaceBranch(program: AstNode, source: string, rel: string, out: Violation[]): void {
  walkAst(program, (node) => {
    if (
      (node.type === "Identifier" || node.type === "JSXIdentifier") &&
      typeof node.name === "string" &&
      SURFACE_BRANCH.has(node.name)
    ) {
      out.push({
        file: rel,
        line: lineOf(source, node.start ?? 0),
        rule: "surface-branch",
        message: "surface comes from tokens and ui primitives — no runtime floor/layout branching",
      });
    }
  });
}

function functionName(node: AstNode): string | undefined {
  if (node.type === "FunctionDeclaration") {
    const id = node["id"] as AstNode | undefined;
    return typeof id?.name === "string" ? id.name : undefined;
  }
  return undefined;
}

function checkConsumerClassMerge(
  program: AstNode,
  source: string,
  rel: string,
  out: Violation[],
): void {
  const coreNames = new Set<string>();
  for (const row of moduleSpecifiersInProgram(program)) {
    if (!/(^|\/)cn(?:\.ts)?$/.test(row.spec)) {
      continue;
    }
    for (const specifier of (row.node["specifiers"] as AstNode[] | undefined) ?? []) {
      if (importedName(specifier) !== "cn") {
        continue;
      }
      const local = specifier["local"] as AstNode | undefined;
      if (typeof local?.name === "string") {
        coreNames.add(local.name);
      }
    }
  }
  if (coreNames.size === 0) {
    return;
  }
  const inspectFunction = (node: AstNode, name: string | undefined): void => {
    if (name === undefined || !(/^[A-Z]/.test(name) || /^use[A-Z]/.test(name))) {
      return;
    }
    walkAst(node, (inner) => {
      if (inner.type !== "CallExpression") {
        return;
      }
      const callee = inner["callee"] as AstNode | undefined;
      if (
        callee?.type === "Identifier" &&
        typeof callee.name === "string" &&
        coreNames.has(callee.name)
      ) {
        out.push({
          file: rel,
          line: lineOf(source, callee.start ?? inner.start ?? 0),
          rule: "consumer-class-merge",
          message: `${name} calls the core cn inside a component/hook — use the local binding from useCn()`,
        });
      }
    });
  };
  walkAst(program, (node) => {
    if (node.type === "FunctionDeclaration") {
      inspectFunction(node, functionName(node));
    } else if (node.type === "VariableDeclarator") {
      const id = node["id"] as AstNode | undefined;
      const init = node["init"] as AstNode | undefined;
      if (
        typeof id?.name === "string" &&
        (init?.type === "ArrowFunctionExpression" || init?.type === "FunctionExpression")
      ) {
        inspectFunction(init, id.name);
      }
    }
  });
}

function checkPlatformPairs(root: string, out: Violation[]): void {
  const src = join(root, UI_ROOT, "src");
  const files = [...walkFiles(src)].filter((file) => !TEST_RE.test(file));
  const set = new Set(files.map((file) => relative(src, file).split(sep).join("/")));
  for (const file of files) {
    const rel = relative(root, file).split(sep).join("/");
    const info = platformBase(file);
    if (info === undefined) {
      continue;
    }
    const relInSrc = relative(src, file).split(sep).join("/");
    const dir = dirname(relInSrc);
    const counterpart = (platform: string): string =>
      join(dir, `${info.base}.${platform}.${info.ext}`).split(sep).join("/");
    const needed =
      info.platform === "web"
        ? [counterpart("native"), counterpart("ios"), counterpart("android")].some((candidate) =>
            set.has(candidate),
          )
        : info.platform === "native"
          ? set.has(counterpart("web"))
          : set.has(counterpart("web")) &&
            set.has(counterpart(info.platform === "ios" ? "android" : "ios"));
    if (!needed && !PLATFORM_PAIR_EXEMPT.has(rel)) {
      out.push({
        file: rel,
        line: 1,
        rule: "platform-pair",
        message: `${basename(file)} has no required platform counterpart`,
      });
    }
    const source = readFileSync(file, "utf8");
    const { program } = parseSync(file, source);
    const typesImport = moduleSpecifiersInProgram(program).some(
      (row) =>
        row.kind === "import" &&
        (row.spec === `./${info.base}.types` || row.spec === `./${info.base}.types.ts`),
    );
    if (!typesImport) {
      out.push({
        file: rel,
        line: 1,
        rule: "platform-pair",
        message: `${basename(file)} must import its contract from ./${info.base}.types`,
      });
    }
  }
}

function checkTokens(root: string, out: Violation[]): void {
  const scan = (dir: string, runtimeOnly: boolean): void => {
    if (!existsSync(dir)) {
      return;
    }
    for (const file of walkFiles(dir)) {
      const rel = relative(root, file).split(sep).join("/");
      const source = readFileSync(file, "utf8");
      const { program } = parseSync(file, source);
      for (const row of moduleSpecifiersInProgram(program)) {
        const external = packageName(row.spec);
        const own = row.spec.startsWith(".");
        if (runtimeOnly) {
          out.push({
            file: rel,
            line: lineOf(source, row.start),
            rule: "tokens-purity",
            message: "ui-tokens runtime and generated code must import nothing",
          });
        } else if (!own && external !== "culori" && external !== undefined) {
          out.push({
            file: rel,
            line: lineOf(source, row.start),
            rule: "tokens-build-deps",
            message: `ui-tokens build code may import only node built-ins, culori and its own files, not ${row.spec}`,
          });
        }
      }
    }
  };
  scan(join(root, TOKENS_ROOT, "generated"), true);
  const runtimeIndex = join(root, TOKENS_ROOT, "src", "index.ts");
  if (existsSync(runtimeIndex)) {
    const source = readFileSync(runtimeIndex, "utf8");
    const { program } = parseSync(runtimeIndex, source);
    for (const row of moduleSpecifiersInProgram(program)) {
      if (row.kind === "import" && !row.typeOnly) {
        out.push({
          file: "packages/ui-tokens/src/index.ts",
          line: lineOf(source, row.start),
          rule: "tokens-purity",
          message: "ui-tokens runtime index must import nothing",
        });
      }
    }
  }
  scan(join(root, TOKENS_ROOT, "src"), false);
}

function checkEmoji(root: string, out: Violation[]): void {
  const packagePath = join(root, EMOJI_ROOT, "package.json");
  if (existsSync(packagePath)) {
    const manifest = JSON.parse(readFileSync(packagePath, "utf8")) as {
      dependencies?: Record<string, string>;
      optionalDependencies?: Record<string, string>;
      peerDependencies?: Record<string, string>;
    };
    const runtime = [
      ...Object.keys(manifest.dependencies ?? {}),
      ...Object.keys(manifest.optionalDependencies ?? {}),
      ...Object.keys(manifest.peerDependencies ?? {}),
    ];
    if (runtime.length > 0) {
      out.push({
        file: "packages/ui-emoji/package.json",
        line: 1,
        rule: "emoji-runtime-deps",
        message: `ui-emoji must not declare runtime dependencies: ${runtime.join(", ")}`,
      });
    }
  }

  const src = join(root, EMOJI_ROOT, "src");
  if (existsSync(src)) {
    for (const file of walkFiles(src)) {
      const rel = relative(root, file).split(sep).join("/");
      const source = readFileSync(file, "utf8");
      const { program } = parseSync(file, source);
      for (const row of moduleSpecifiersInProgram(program)) {
        const line = lineOf(source, row.start);
        if (/^react(?:$|[/-])/.test(row.spec)) {
          out.push({
            file: rel,
            line,
            rule: "emoji-react",
            message: `${row.spec} is forbidden — ui-emoji is React-free and React-Native-free`,
          });
        }
        if (
          row.spec === "@qntx/ui" ||
          row.spec.startsWith("@qntx/ui/") ||
          row.spec.startsWith("@meowl/") ||
          row.spec.startsWith("@qntx/social")
        ) {
          out.push({
            file: rel,
            line,
            rule: "emoji-product-code",
            message: `${row.spec} is product code and must not be imported by ui-emoji`,
          });
        }
        if (row.spec.startsWith(".") || row.spec.startsWith("/")) {
          const target = resolve(dirname(file), row.spec);
          const emojiAbs = resolve(root, EMOJI_ROOT);
          if (target !== emojiAbs && !target.startsWith(emojiAbs + sep)) {
            out.push({
              file: rel,
              line,
              rule: "emoji-product-code",
              message: `relative import ${row.spec} escapes packages/ui-emoji`,
            });
          }
        } else if (!TEST_RE.test(rel) && !row.typeOnly && packageName(row.spec) !== undefined) {
          out.push({
            file: rel,
            line,
            rule: "emoji-runtime-deps",
            message: `ui-emoji runtime source must import no external package, not ${row.spec}`,
          });
        }
      }
    }
  }

  const barrel = join(root, UI_ROOT, "src", "index.ts");
  if (existsSync(barrel)) {
    const source = readFileSync(barrel, "utf8");
    const { program } = parseSync(barrel, source);
    for (const row of moduleSpecifiersInProgram(program)) {
      if (row.spec === "@qntx/ui-emoji" || row.spec.startsWith("@qntx/ui-emoji/")) {
        out.push({
          file: "packages/ui/src/index.ts",
          line: lineOf(source, row.start),
          rule: "emoji-ui-barrel",
          message: "the root barrel of @qntx/ui must not pull in ui-emoji",
        });
      }
    }
  }
}

function readShellModules(read: (file: string) => string): Set<string> {
  const { shellModules } = classifyOutgoing(read(RFC), parseBarrel(BARREL, read(BARREL)));
  return new Set([...shellModules].map((spec) => posix.join(posix.dirname(BARREL), spec)));
}

const stem = (file: string) => file.replace(PLATFORM_RE, "").replace(SOURCE_RE, "");

function sourceCandidates(path: string, host: InventoryPlatform): string[] {
  const base = path.replace(/\.jsx?$/, "");
  if (host === "web") {
    if (SOURCE_RE.test(path)) {
      return [path];
    }
    // Explicit JavaScript paths substitute the extension without probing platform siblings.
    const extensions = base === path ? [".web.tsx", ".web.ts", ".tsx", ".ts"] : [".ts", ".tsx"];
    return extensions.map((ext) => base + ext);
  }
  return [
    base,
    ...[`.${host}`, ".native", ""].flatMap((s) => [`${base}${s}.ts`, `${base}${s}.tsx`]),
  ];
}

function shellEdges(files: Set<string>, shell: Set<string>) {
  const edges = new Map<string, Violation>();
  function collect(file: string, source: string, rows: ModuleSpecifierRow[]) {
    if (file === BARREL || TEST_RE.test(file) || shell.has(stem(file))) {
      return;
    }
    const platform = platformBase(file)?.platform;
    for (const row of rows) {
      if (row.typeOnly || !row.spec.startsWith(".")) {
        continue;
      }
      const path = posix.join(posix.dirname(file), row.spec);
      for (const host of INVENTORY_PLATFORMS) {
        if (platform && platform !== host && !(platform === "native" && host !== "web")) {
          continue;
        }
        const target = sourceCandidates(path, host).find((candidate) => files.has(candidate));
        if (!target || !shell.has(stem(target))) {
          continue;
        }
        const key = JSON.stringify([file, host, target]);
        if (!edges.has(key)) {
          edges.set(key, {
            file,
            line: lineOf(source, row.start),
            rule: "shell-dependency",
            message: `${host}: new dependency on ${target}`,
          });
        }
      }
    }
  }
  return { collect, edges };
}

function newShellEdges(root: string, current: Map<string, Violation>): Violation[] {
  const git = (...args: string[]) =>
    execFileSync("git", args, {
      cwd: root,
      encoding: "utf8",
      stdio: "pipe",
      timeout: 10_000,
    });
  try {
    const base = git("merge-base", "HEAD", "origin/main").trim();
    const read = (file: string) => git("show", `${base}:${file}`);
    const files = new Set(
      git("ls-tree", "-rz", "--name-only", base, "--", "packages/ui/src").split("\0"),
    );
    const baseline = shellEdges(files, readShellModules(read));
    // Only these senders could produce a matching edge at the merge base.
    for (const file of new Set([...current.values()].map((edge) => edge.file))) {
      if (files.has(file)) {
        const source = read(file);
        baseline.collect(file, source, moduleSpecifiersInProgram(parseBarrel(file, source)));
      }
    }
    return [...current].filter(([key]) => !baseline.edges.has(key)).map(([, edge]) => edge);
  } catch (error) {
    throw new Error(
      "Cannot read shell dependencies at merge base with origin/main. Fetch origin/main and check the base sources.",
      { cause: error },
    );
  }
}

export function checkBoundaries(root: string): Violation[] {
  const out: Violation[] = [];
  const packageJson = JSON.parse(readFileSync(join(root, UI_ROOT, "package.json"), "utf8")) as {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
    peerDependencies?: Record<string, string>;
  };
  const dependencies = new Set(Object.keys(packageJson.dependencies ?? {}));
  const peers = new Set(Object.keys(packageJson.peerDependencies ?? {}));
  const devDependencies = new Set(Object.keys(packageJson.devDependencies ?? {}));
  const src = join(root, UI_ROOT, "src");
  const files = new Set(
    [...walkFiles(src)].map((file) => relative(root, file).split(sep).join("/")).toSorted(),
  );
  const current = shellEdges(
    files,
    readShellModules((file) => readFileSync(join(root, file), "utf8")),
  );
  for (const rel of files) {
    const file = join(root, rel);
    const source = readFileSync(file, "utf8");
    const program = parseBarrel(file, source);
    const ast = program as unknown as AstNode;
    const rows = moduleSpecifiersInProgram(ast);
    current.collect(rel, source, rows);
    const platform = platformBase(file)?.platform;
    const devFile = TEST_RE.test(rel);
    for (const row of rows) {
      const line = lineOf(source, row.start);
      if (row.spec.startsWith("@meowl/") || row.spec.startsWith("@lingui/")) {
        out.push({
          file: rel,
          line,
          rule: "forbidden-import",
          message: `${row.spec} is forbidden`,
        });
      }
      if (
        row.spec.startsWith("@qntx/") &&
        row.spec !== "@qntx/ui-tokens" &&
        !row.spec.startsWith("@qntx/ui-tokens/")
      ) {
        out.push({
          file: rel,
          line,
          rule: "forbidden-import",
          message: `packages/ui may import only @qntx/ui-tokens, not ${row.spec}`,
        });
      }
      if (row.spec.startsWith(".") || row.spec.startsWith("/")) {
        const target = resolve(dirname(file), row.spec);
        const uiAbs = resolve(root, UI_ROOT);
        if (target !== uiAbs && !target.startsWith(uiAbs + sep)) {
          out.push({
            file: rel,
            line,
            rule: "no-relative-escape",
            message: `relative import ${row.spec} escapes packages/ui`,
          });
        }
      } else {
        const name = packageName(row.spec);
        if (
          name !== undefined &&
          !dependencies.has(name) &&
          !peers.has(name) &&
          !(devFile || row.typeOnly ? devDependencies.has(name) : false)
        ) {
          out.push({
            file: rel,
            line,
            rule: "deps-declared",
            message: `packages/ui imports ${name} without declaring it in dependencies, peerDependencies, or an allowed devDependency`,
          });
        }
      }
      if (!row.typeOnly && !devFile) {
        if (
          (platform === "web" || platform === undefined) &&
          NATIVE_ONLY.some((re) => re.test(row.spec))
        ) {
          out.push({
            file: rel,
            line,
            rule: "platform-isolation",
            message: `${row.spec} is native-only`,
          });
        }
        if (
          (platform === "native" ||
            platform === "ios" ||
            platform === "android" ||
            platform === undefined) &&
          WEB_ONLY.some((re) => re.test(row.spec))
        ) {
          out.push({
            file: rel,
            line,
            rule: "platform-isolation",
            message: `${row.spec} is web-only`,
          });
        }
      }
      if (
        row.kind === "import" &&
        !devFile &&
        !MATERIAL_OWNERS.some((owner) => rel.startsWith(owner)) &&
        (MATERIAL_MODULES.has(row.spec) || row.names.some((name) => MATERIAL_PRIMITIVES.has(name)))
      ) {
        out.push({
          file: rel,
          line,
          rule: "material-owner",
          message: "blur/glass material belongs to the owning material primitive",
        });
      }
      const pressBanned = PRESS_PRIMITIVE_IMPORTS[row.spec];
      if (!devFile && !PRESS_PRIMITIVE_OWNERS.has(rel) && pressBanned !== undefined) {
        for (const name of row.names) {
          if (pressBanned.has(name)) {
            out.push({
              file: rel,
              line,
              rule: "press-primitive",
              message: "press targets go through the Pressable primitive — it owns press feedback",
            });
          }
        }
      }
    }
    if (rel.endsWith(".types.ts")) {
      checkTypesContract(ast, source, rel, out);
    }
    if (!devFile && platform !== "web" && file.endsWith(".tsx")) {
      checkNoDomJsx(ast, source, rel, out);
    }
    if (!devFile) {
      checkReanimatedDeps(ast, source, rel, out);
      checkSurfaceBranch(ast, source, rel, out);
      checkConsumerClassMerge(ast, source, rel, out);
      if (!rel.startsWith("packages/ui/src/primitives/squircle-view.")) {
        for (const match of source.matchAll(/\b(?:borderCurve|border-curve|corner-shape)\b/g)) {
          out.push({
            file: rel,
            line: lineOf(source, match.index ?? 0),
            rule: "curvature-owner",
            message:
              "borderCurve/corner-shape only in SquircleView — render the surface through it",
          });
        }
      }
    }
  }
  out.push(...newShellEdges(root, current.edges));
  checkPlatformPairs(root, out);
  checkTokens(root, out);
  checkEmoji(root, out);
  return out;
}

if (import.meta.main) {
  const violations = checkBoundaries(join(import.meta.dirname, ".."));
  for (const violation of violations) {
    console.error(`${violation.file}:${violation.line}  ${violation.rule}  ${violation.message}`);
  }
  if (violations.length > 0) {
    process.exit(1);
  }
  console.log("boundary check passed");
}
