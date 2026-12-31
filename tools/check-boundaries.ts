import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
/**
 * Repository boundary rules for packages/ui, packages/ui-tokens and packages/ui-emoji: platform
 * isolation, DOM-free shared/native JSX, platform-pair contracts, primitive ownership, dependency
 * declaration, forbidden package/import escapes, token-purity, emoji-package purity, and the
 * consumer class-merge rule (components and hooks must merge through useCn(), never the imported
 * core cn).
 */
import { builtinModules } from "node:module";
import { basename, dirname, join, relative, resolve, sep } from "node:path";

import { parseSync } from "oxc-parser";
import type { Comment } from "oxc-parser";

import { walkAst } from "./ast.ts";
import type { AstNode } from "./ast.ts";
import { moduleSpecifiersInProgram } from "./module-specifiers.ts";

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

const FORBIDDEN_PRODUCT_DEP_RE =
  /^(?:@meowl\/|@ovo\/|@qntx\/(?:social(?:$|[/-])|ovo(?:$|[/-])|nostr(?:$|[/-])|wallet|spark(?:$|[/-])))/;
const FORBIDDEN_WORDS = new Set([
  "meowl",
  "ovo",
  "nostr",
  "lightning",
  "npub",
  "nsec",
  "imeta",
  "sats",
  "btc",
  "eth",
  "bitcoin",
  "ethereum",
]);
const WORD_TOKEN_RE = /[A-Z]+(?=[A-Z][a-z]|[^A-Za-z]|$)|[A-Z]?[a-z]+/g;
const NIP_RE = /(?:(?<![A-Za-z0-9])nip[-_ ]?\d{1,4}|(?<=[a-z])Nip\d{1,4})(?![A-Za-z0-9])/gi;
const ADDRESS_PATTERNS: ReadonlyArray<readonly [label: string, pattern: RegExp]> = [
  ["EVM address", /(?<![0-9A-Za-z_])0x[0-9a-fA-F]{40}(?![0-9A-Za-z_])/g],
  ["Bitcoin bech32 address", /(?<![0-9A-Za-z])bc1[0-9a-z]{6,87}(?![0-9A-Za-z])/gi],
  [
    "BOLT11 invoice",
    /(?<![0-9A-Za-z])ln(?:bc|tb|bcrt)(?:\d+[munp])?1[0-9a-z]{6,}(?![0-9A-Za-z])/gi,
  ],
  [
    "Nostr bech32 identifier",
    /(?<![0-9A-Za-z])(?:npub|nsec|note|nevent|nprofile|naddr|nrelay)1[0-9a-z]{6,}(?![0-9A-Za-z])/gi,
  ],
];
const PROSE_RE = /\p{L}/u;
const USER_FACING_ATTRS = new Set([
  "aria-label",
  "aria-description",
  "aria-placeholder",
  "aria-roledescription",
  "aria-valuetext",
  "accessibilityLabel",
  "accessibilityHint",
  "title",
  "alt",
  "placeholder",
  "label",
]);

function lineOf(source: string, offset: number): number {
  return source.slice(0, offset).split("\n").length;
}

function lineAt(source: string, baseOffset: number, text: string, index: number): number {
  return lineOf(source, baseOffset) + text.slice(0, index).split("\n").length - 1;
}

function parseSource(
  file: string,
  source: string,
  rel: string,
  out: Violation[],
): { program: AstNode; comments: ReadonlyArray<Comment> } | undefined {
  const result = parseSync(file, source);
  if (result.errors.length > 0) {
    for (const error of result.errors) {
      out.push({
        file: rel,
        line: lineOf(source, error.labels[0]?.start ?? 0),
        rule: "parse-error",
        message: error.message,
      });
    }
    return undefined;
  }
  return { program: result.program as unknown as AstNode, comments: result.comments };
}

function checkForbiddenManifestDeps(
  raw: string,
  manifest: {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
    peerDependencies?: Record<string, string>;
    optionalDependencies?: Record<string, string>;
  },
  rel: string,
  out: Violation[],
): void {
  const sections = [
    manifest.dependencies,
    manifest.devDependencies,
    manifest.peerDependencies,
    manifest.optionalDependencies,
  ];
  const rawLines = raw.split("\n");
  for (const section of sections) {
    for (const dep of Object.keys(section ?? {})) {
      if (!FORBIDDEN_PRODUCT_DEP_RE.test(dep)) {
        continue;
      }
      const keyToken = JSON.stringify(dep);
      const lineIndex = rawLines.findIndex((text) => text.includes(keyToken));
      out.push({
        file: rel,
        line: lineIndex === -1 ? 1 : lineIndex + 1,
        rule: "forbidden-dependency",
        message: `${dep} is a forbidden product dependency`,
      });
    }
  }
}

function scanTextForVocabularyAndAddresses(
  text: string,
  source: string,
  baseOffset: number,
  rel: string,
  out: Violation[],
  checkAddresses: boolean,
): void {
  for (const match of text.matchAll(WORD_TOKEN_RE)) {
    if (FORBIDDEN_WORDS.has(match[0].toLowerCase())) {
      out.push({
        file: rel,
        line: lineAt(source, baseOffset, text, match.index ?? 0),
        rule: "product-vocabulary",
        message: `forbidden product/protocol term "${match[0]}"`,
      });
    }
  }
  for (const match of text.matchAll(NIP_RE)) {
    out.push({
      file: rel,
      line: lineAt(source, baseOffset, text, match.index ?? 0),
      rule: "product-vocabulary",
      message: `forbidden product/protocol term "${match[0]}"`,
    });
  }
  if (!checkAddresses) {
    return;
  }
  for (const [label, pattern] of ADDRESS_PATTERNS) {
    for (const match of text.matchAll(pattern)) {
      out.push({
        file: rel,
        line: lineAt(source, baseOffset, text, match.index ?? 0),
        rule: "address-literal",
        message: `forbidden ${label} literal`,
      });
    }
  }
}

function checkProductVocabularyAndAddresses(
  program: AstNode,
  comments: ReadonlyArray<Comment>,
  source: string,
  rel: string,
  skipStarts: ReadonlySet<number>,
  out: Violation[],
): void {
  walkAst(program, (node) => {
    if (
      (node.type === "Identifier" ||
        node.type === "JSXIdentifier" ||
        node.type === "PrivateIdentifier") &&
      typeof node.name === "string"
    ) {
      scanTextForVocabularyAndAddresses(node.name, source, node.start ?? 0, rel, out, false);
      return;
    }
    if (node.type === "Literal") {
      if (skipStarts.has(node.start ?? -1)) {
        return;
      }
      if (typeof node.value === "string") {
        scanTextForVocabularyAndAddresses(node.value, source, node.start ?? 0, rel, out, true);
        return;
      }
      const regex = node["regex"] as { pattern?: unknown } | undefined;
      if (typeof regex?.pattern === "string") {
        scanTextForVocabularyAndAddresses(regex.pattern, source, node.start ?? 0, rel, out, true);
      }
      return;
    }
    if (node.type === "TemplateElement") {
      const value = node.value as { cooked?: unknown; raw?: unknown } | undefined;
      const text =
        typeof value?.cooked === "string"
          ? value.cooked
          : typeof value?.raw === "string"
            ? value.raw
            : "";
      if (text !== "") {
        scanTextForVocabularyAndAddresses(text, source, node.start ?? 0, rel, out, true);
      }
      return;
    }
    if (node.type === "JSXText" && typeof node.value === "string") {
      scanTextForVocabularyAndAddresses(node.value, source, node.start ?? 0, rel, out, true);
    }
  });
  for (const comment of comments) {
    scanTextForVocabularyAndAddresses(comment.value, source, comment.start, rel, out, true);
  }
}

function checkJsxCopyExpr(
  expr: AstNode | undefined,
  source: string,
  rel: string,
  out: Violation[],
): void {
  if (expr === undefined) {
    return;
  }
  if (expr.type === "ParenthesizedExpression") {
    checkJsxCopyExpr(expr["expression"] as AstNode | undefined, source, rel, out);
    return;
  }
  if (expr.type === "Literal" && typeof expr.value === "string" && PROSE_RE.test(expr.value)) {
    out.push({
      file: rel,
      line: lineOf(source, expr.start ?? 0),
      rule: "no-jsx-copy",
      message: `shipped component must not embed literal JSX copy ${JSON.stringify(expr.value)}`,
    });
    return;
  }
  if (expr.type === "TemplateLiteral") {
    for (const quasi of (expr["quasis"] as AstNode[] | undefined) ?? []) {
      const value = quasi.value as { cooked?: unknown } | undefined;
      const cooked = typeof value?.cooked === "string" ? value.cooked : "";
      if (PROSE_RE.test(cooked)) {
        out.push({
          file: rel,
          line: lineOf(source, quasi.start ?? expr.start ?? 0),
          rule: "no-jsx-copy",
          message: `shipped component must not embed template JSX copy ${JSON.stringify(cooked)}`,
        });
      }
    }
    for (const sub of (expr["expressions"] as AstNode[] | undefined) ?? []) {
      checkJsxCopyExpr(sub, source, rel, out);
    }
    return;
  }
  if (expr.type === "LogicalExpression") {
    checkJsxCopyExpr(expr["left"] as AstNode | undefined, source, rel, out);
    checkJsxCopyExpr(expr["right"] as AstNode | undefined, source, rel, out);
    return;
  }
  if (expr.type === "ConditionalExpression") {
    checkJsxCopyExpr(expr["consequent"] as AstNode | undefined, source, rel, out);
    checkJsxCopyExpr(expr["alternate"] as AstNode | undefined, source, rel, out);
  }
}

function checkNoJsxCopy(program: AstNode, source: string, rel: string, out: Violation[]): void {
  walkAst(program, (node) => {
    if (node.type === "JSXElement" || node.type === "JSXFragment") {
      for (const child of (node["children"] as AstNode[] | undefined) ?? []) {
        if (
          child.type === "JSXText" &&
          typeof child.value === "string" &&
          PROSE_RE.test(child.value)
        ) {
          out.push({
            file: rel,
            line: lineOf(source, child.start ?? 0),
            rule: "no-jsx-copy",
            message: `shipped component must not embed literal JSX copy ${JSON.stringify(child.value.trim())}`,
          });
        } else if (child.type === "JSXExpressionContainer") {
          checkJsxCopyExpr(child["expression"] as AstNode | undefined, source, rel, out);
        }
      }
      return;
    }
    if (node.type === "JSXAttribute") {
      const nameNode = node.name as AstNode | undefined;
      const name =
        nameNode?.type === "JSXIdentifier" && typeof nameNode.name === "string"
          ? nameNode.name
          : "";
      if (!USER_FACING_ATTRS.has(name)) {
        return;
      }
      const value = node.value as AstNode | undefined;
      if (
        value?.type === "Literal" &&
        typeof value.value === "string" &&
        PROSE_RE.test(value.value)
      ) {
        out.push({
          file: rel,
          line: lineOf(source, value.start ?? 0),
          rule: "no-jsx-copy",
          message: `shipped component must not embed ${name} copy ${JSON.stringify(value.value)}`,
        });
      } else if (value?.type === "JSXExpressionContainer") {
        checkJsxCopyExpr(value["expression"] as AstNode | undefined, source, rel, out);
      }
    }
  });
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
    const parsed = parseSource(file, source, rel, out);
    if (parsed === undefined) {
      continue;
    }
    const typesImport = moduleSpecifiersInProgram(parsed.program).some(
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
      const parsed = parseSource(file, source, rel, out);
      if (parsed === undefined) {
        continue;
      }
      for (const row of moduleSpecifiersInProgram(parsed.program)) {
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
    const parsed = parseSource(runtimeIndex, source, "packages/ui-tokens/src/index.ts", out);
    if (parsed !== undefined) {
      for (const row of moduleSpecifiersInProgram(parsed.program)) {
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
  }
  scan(join(root, TOKENS_ROOT, "src"), false);
}

function checkEmoji(root: string, out: Violation[]): void {
  const packagePath = join(root, EMOJI_ROOT, "package.json");
  if (existsSync(packagePath)) {
    const raw = readFileSync(packagePath, "utf8");
    const manifest = JSON.parse(raw) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
      optionalDependencies?: Record<string, string>;
      peerDependencies?: Record<string, string>;
    };
    checkForbiddenManifestDeps(raw, manifest, "packages/ui-emoji/package.json", out);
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
      const parsed = parseSource(file, source, rel, out);
      if (parsed === undefined) {
        continue;
      }
      const { program: ast, comments } = parsed;
      const rows = moduleSpecifiersInProgram(ast);
      const specStarts = new Set(
        rows
          .map((row) => {
            const specNode =
              row.node.type === "CallExpression"
                ? (row.node["arguments"] as AstNode[] | undefined)?.[0]
                : (row.node["source"] as AstNode | undefined);
            return specNode?.start;
          })
          .filter((start): start is number => typeof start === "number"),
      );
      for (const row of rows) {
        const line = lineOf(source, row.start);
        if (/^react(?:$|[/-])/.test(row.spec)) {
          out.push({
            file: rel,
            line,
            rule: "emoji-react",
            message: `${row.spec} is forbidden — ui-emoji is React-free and React-Native-free`,
          });
        }
        if (FORBIDDEN_PRODUCT_DEP_RE.test(row.spec)) {
          out.push({
            file: rel,
            line,
            rule: "forbidden-import",
            message: `${row.spec} is forbidden product code`,
          });
        } else if (row.spec === "@qntx/ui" || row.spec.startsWith("@qntx/ui/")) {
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
      if (!rel.endsWith(".gen.ts")) {
        checkProductVocabularyAndAddresses(ast, comments, source, rel, specStarts, out);
        if (!TEST_RE.test(rel)) {
          checkNoJsxCopy(ast, source, rel, out);
        }
      }
    }
  }

  const barrel = join(root, UI_ROOT, "src", "index.ts");
  if (existsSync(barrel)) {
    const source = readFileSync(barrel, "utf8");
    const parsed = parseSource(barrel, source, "packages/ui/src/index.ts", out);
    if (parsed !== undefined) {
      for (const row of moduleSpecifiersInProgram(parsed.program)) {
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
}

export function checkBoundaries(root: string): Violation[] {
  const out: Violation[] = [];
  const rawPackageJson = readFileSync(join(root, UI_ROOT, "package.json"), "utf8");
  const packageJson = JSON.parse(rawPackageJson) as {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
    peerDependencies?: Record<string, string>;
    optionalDependencies?: Record<string, string>;
  };
  checkForbiddenManifestDeps(rawPackageJson, packageJson, "packages/ui/package.json", out);
  const dependencies = new Set(Object.keys(packageJson.dependencies ?? {}));
  const peers = new Set(Object.keys(packageJson.peerDependencies ?? {}));
  const devDependencies = new Set(Object.keys(packageJson.devDependencies ?? {}));
  const src = join(root, UI_ROOT, "src");
  for (const file of walkFiles(src)) {
    const rel = relative(root, file).split(sep).join("/");
    const source = readFileSync(file, "utf8");
    const parsed = parseSource(file, source, rel, out);
    if (parsed === undefined) {
      continue;
    }
    const { program: ast, comments } = parsed;
    const rows = moduleSpecifiersInProgram(ast);
    const specStarts = new Set(
      rows
        .map((row) => {
          const specNode =
            row.node.type === "CallExpression"
              ? (row.node["arguments"] as AstNode[] | undefined)?.[0]
              : (row.node["source"] as AstNode | undefined);
          return specNode?.start;
        })
        .filter((start): start is number => typeof start === "number"),
    );
    const platform = platformBase(file)?.platform;
    const devFile = TEST_RE.test(rel);
    const inEmoji = rel.startsWith("packages/ui/src/emoji/");
    const emojiSrcAbs = resolve(root, UI_ROOT, "src", "emoji");
    for (const row of rows) {
      const line = lineOf(source, row.start);
      if (FORBIDDEN_PRODUCT_DEP_RE.test(row.spec) || row.spec.startsWith("@lingui/")) {
        out.push({
          file: rel,
          line,
          rule: "forbidden-import",
          message: `${row.spec} is forbidden`,
        });
      } else if (
        row.spec.startsWith("@qntx/") &&
        row.spec !== "@qntx/ui-tokens" &&
        !row.spec.startsWith("@qntx/ui-tokens/") &&
        !(inEmoji && (row.spec === "@qntx/ui-emoji" || row.spec.startsWith("@qntx/ui-emoji/")))
      ) {
        out.push({
          file: rel,
          line,
          rule: "forbidden-import",
          message: inEmoji
            ? `packages/ui/src/emoji may import only @qntx/ui-tokens and @qntx/ui-emoji, not ${row.spec}`
            : `packages/ui may import only @qntx/ui-tokens, not ${row.spec}`,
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
        } else if (target === emojiSrcAbs || target.startsWith(emojiSrcAbs + sep)) {
          if (rel === "packages/ui/src/index.ts") {
            out.push({
              file: rel,
              line,
              rule: "emoji-ui-barrel",
              message: "the root barrel of @qntx/ui must not pull in emoji modules",
            });
          } else if (!inEmoji && !devFile && rel !== "packages/ui/src/gallery/specimens.gen.ts") {
            out.push({
              file: rel,
              line,
              rule: "emoji-isolation",
              message: "only packages/ui/src/emoji/ may import emoji modules",
            });
          }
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
    if (!rel.endsWith(".gen.ts")) {
      checkProductVocabularyAndAddresses(ast, comments, source, rel, specStarts, out);
    }
    if (!devFile && !rel.endsWith(".gen.ts")) {
      checkNoJsxCopy(ast, source, rel, out);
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
  checkPlatformPairs(root, out);
  checkTokens(root, out);
  checkEmoji(root, out);
  return out;
}

if (import.meta.main) {
  const root = process.argv[2] ? resolve(process.argv[2]) : join(import.meta.dirname, "..");
  const violations = checkBoundaries(root);
  for (const violation of violations) {
    console.error(`${violation.file}:${violation.line}  ${violation.rule}  ${violation.message}`);
  }
  if (violations.length > 0) {
    process.exit(1);
  }
  console.log("boundary check passed");
}
