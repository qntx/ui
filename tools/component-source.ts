import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { parseSync, Visitor } from "oxc-parser";
import type {
  Argument,
  Expression,
  Program,
  TSType,
  TSPropertySignature,
  JSXAttribute,
} from "oxc-parser";

import { core } from "../packages/ui-tokens/src/build";
import { colorStem } from "../packages/ui-tokens/src/emit/shared";
import { scanClasses } from "./check-classnames";
import { checkGroundTruth, splitVariants, utilityFamily } from "./class-ground-truth";
import type { Component } from "./component-registry";
import { slug } from "./component-registry";

export const stem = (name: string): string => `packages/ui/src/components/${slug(name)}`;

export function entryFiles(
  root: string,
  name: string,
): { web: string; native: string; sources: string[] } {
  const base = stem(name);
  const resolve = (suffixes: string[]) => {
    for (const suffix of suffixes) {
      for (const ext of ["tsx", "ts"]) {
        const file = `${base}.${suffix}.${ext}`;
        if (existsSync(join(root, file))) {
          return file;
        }
      }
    }
    return `${base}.tsx`;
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

export function parse(file: string, text: string): Program {
  const { program, errors } = parseSync(file, text);
  const [error] = errors;
  if (error) {
    throw new Error(`${file}: ${error.message}`);
  }
  return program;
}

const recipeName = (part: string) => part.charAt(0).toLowerCase() + part.slice(1);

type Domains = Map<string, Set<string> | "boolean">;

function properties(value: Argument | null | undefined): Map<string, Expression> {
  const result = new Map<string, Expression>();
  if (value?.type === "ObjectExpression") {
    for (const prop of value.properties) {
      if (prop.type !== "Property" || prop.computed) {
        continue;
      }
      const key =
        prop.key.type === "Identifier"
          ? prop.key.name
          : prop.key.type === "Literal"
            ? prop.key.value
            : undefined;
      if (typeof key === "string") {
        result.set(key, prop.value);
      }
    }
  }
  return result;
}

function checkVariants(
  config: Argument | undefined,
  domains: Domains,
  fail: (reason: string) => void,
): string[] {
  const fields = properties(config);
  const variants = properties(fields.get("variants"));
  const choices = new Map<string, Set<string>>();
  for (const key of new Set([...domains.keys(), ...variants.keys()])) {
    const defined = new Set(properties(variants.get(key)).keys());
    const typed = domains.get(key);
    if (typed === "boolean" && !variants.has(key)) {
      continue;
    }
    choices.set(key, defined);
    if (!typed || defined.size === 0) {
      fail(`${key} needs both a typed prop and a variant map`);
    }
    for (const choice of defined) {
      if (typed === "boolean" ? choice !== "true" && choice !== "false" : !typed?.has(choice)) {
        fail(`${key} recipe choice ${choice} is not typed`);
      }
    }
    if (!typed || typed === "boolean") {
      continue;
    }
    for (const choice of typed) {
      if (!defined.has(choice)) {
        fail(`${key} has no recipe for ${choice}`);
      }
    }
  }
  function checkSelections(value: Argument | null, compound: boolean) {
    if (value?.type !== "ObjectExpression") {
      fail("use literal defaults and compound variants");
      return;
    }
    for (const [key, selection] of properties(value)) {
      if (compound && (key === "class" || key === "className")) {
        continue;
      }
      const options =
        compound && selection.type === "ArrayExpression" ? selection.elements : [selection];
      for (const option of options) {
        if (option?.type !== "Literal" || !choices.get(key)?.has(String(option.value))) {
          fail(
            `${key} invalid recipe selection ${option?.type === "Literal" ? String(option.value) : "expression"}`,
          );
        }
      }
    }
  }
  const defaults = fields.get("defaultVariants");
  if (defaults) {
    checkSelections(defaults, false);
  }
  const compound = fields.get("compoundVariants");
  if (compound?.type === "ArrayExpression") {
    for (const item of compound.elements) {
      checkSelections(item, true);
    }
  }
  return [...variants.keys()];
}

async function checkRecipes(
  root: string,
  name: string,
  domains: Map<string, Domains>,
  files: ReadonlyArray<string>,
  contrast: Component["contrast"],
) {
  const axes = new Map<string, string[]>();
  const styles = `${stem(name)}.styles.ts`;
  const path = join(root, styles);
  if (!existsSync(path)) {
    return { errors: [`${name}: missing slot recipes at ${styles}`], axes };
  }
  const errors: string[] = [];
  const fail = (reason: string) => {
    errors.push(`${name}: ${styles}: ${reason}`);
  };
  const program = parse(styles, readFileSync(path, "utf8"));
  const required = new Map(
    [...domains].map(([part, values]) => [recipeName(part), { part, values }]),
  );
  const calls = new Set<number>();
  const imported = program.body.some(
    (node) =>
      node.type === "ImportDeclaration" &&
      node.source.value === "class-variance-authority" &&
      node.specifiers.some(
        (spec) =>
          spec.type === "ImportSpecifier" &&
          spec.local.name === "cva" &&
          spec.imported.type === "Identifier" &&
          spec.imported.name === "cva",
      ),
  );
  if (!imported) {
    fail("import cva from class-variance-authority");
  }
  for (const node of program.body) {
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
      const part = required.get(id.name);
      calls.add(init.start);
      if (!part) {
        fail(`unexpected slot recipe ${id.name}`);
        continue;
      }
      required.delete(id.name);
      const [, config] = init.arguments;
      axes.set(id.name, checkVariants(config, part.values, fail));
      if (config && config.type !== "ObjectExpression") {
        fail(`${id.name}: use a literal cva config`);
      }
    }
  }
  for (const { part } of required.values()) {
    fail(`missing ${part} slot recipe`);
  }
  new Visitor({
    CallExpression(node) {
      if (
        node.callee.type === "Identifier" &&
        node.callee.name === "cva" &&
        !calls.has(node.start)
      ) {
        fail("extra cva call outside exported slot recipes");
      }
    },
    Property(node) {
      const key =
        node.key.type === "Identifier"
          ? node.key.name
          : node.key.type === "Literal"
            ? node.key.value
            : undefined;
      if (
        (key === "variants" && node.value.type !== "ObjectExpression") ||
        (key === "compoundVariants" && node.value.type !== "ArrayExpression") ||
        node.computed
      ) {
        fail("use literal variant maps in slot recipes");
      }
    },
    SpreadElement() {
      fail("cannot verify spread in slot recipe");
    },
  }).visit(program);

  const { occurrences, violations } = scanClasses(root, [styles, ...files]);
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
  for (const { file, className, line } of occurrences) {
    const { utility } = splitVariants(className);
    if (file !== styles) {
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
  return { errors, axes };
}

const vocabulary = {
  variant: ["solid", "soft", "outline", "ghost"],
  tone: ["neutral", "accent", "danger", "success", "warning"],
  size: ["sm", "md", "lg"],
};

function validChoice(name: string, key: keyof typeof vocabulary, choice: string) {
  return (
    vocabulary[key].includes(choice) ||
    (name === "Button" && key === "variant" && choice === "link")
  );
}

function checkTypes(
  program: Program,
  name: string,
  component: Component,
  fail: (reason: string) => void,
) {
  const declarations = new Map<string, TSType>();
  const exported = new Set<string>();
  for (const node of program.body) {
    const decl = node.type === "ExportNamedDeclaration" ? node.declaration : node;
    if (decl?.type === "TSTypeAliasDeclaration") {
      declarations.set(decl.id.name, decl.typeAnnotation);
      if (node.type === "ExportNamedDeclaration") {
        exported.add(decl.id.name);
      }
    }
  }

  function resolve(type: TSType): TSType {
    if (type.type === "TSTypeReference" && type.typeName.type === "Identifier") {
      return declarations.get(type.typeName.name) ?? type;
    }
    return type;
  }
  function values(prop: TSPropertySignature | undefined): TSType[] {
    const type = prop?.typeAnnotation?.typeAnnotation;
    if (!type) {
      return [];
    }
    function members(input: TSType): TSType[] {
      const value = resolve(input);
      if (value.type === "TSParenthesizedType") {
        return members(value.typeAnnotation);
      }
      if (value.type === "TSUnionType") {
        return value.types.flatMap(members);
      }
      if (prop?.optional && value.type === "TSUndefinedKeyword") {
        return [];
      }
      return [value];
    }
    return members(type);
  }
  const domains = new Map<string, Domains>();
  function branches(type: TSType): TSPropertySignature[][] {
    const value = resolve(type);
    if (value.type === "TSUnionType") {
      return value.types.flatMap(branches);
    }
    if (value.type === "TSIntersectionType") {
      let rows: TSPropertySignature[][] = [[]];
      for (const member of value.types) {
        const options = branches(member);
        const combinations: TSPropertySignature[][] = [];
        for (const row of rows) {
          for (const option of options) {
            combinations.push([...row, ...option]);
          }
        }
        rows = combinations;
      }
      return rows;
    }
    if (value.type === "TSParenthesizedType") {
      return branches(value.typeAnnotation);
    }
    if (value.type !== "TSTypeLiteral") {
      return [[]];
    }
    return [value.members.filter((member) => member.type === "TSPropertySignature")];
  }
  for (const [part, info] of Object.entries(component.parts)) {
    const choices: Domains = new Map();
    domains.set(part, choices);
    const id = `${name}${part}Props`;
    const type = declarations.get(id);
    if (!type || !exported.has(id)) {
      fail(`missing exported ${id}`);
      continue;
    }
    const rows = branches(type);
    if (info.kind !== "content" && rows.length < 2) {
      fail(`${id} needs an accessible-name union`);
    }
    for (const row of rows) {
      const props = new Map(
        row.map((prop) => [
          prop.key.type === "Identifier"
            ? prop.key.name
            : prop.key.type === "Literal"
              ? prop.key.value
              : undefined,
          prop,
        ]),
      );
      const children = props.get("children");
      const aria = props.get("aria-label");
      if (!children) {
        fail(`${id} requires children`);
      }
      const className = values(props.get("className"));
      if (className.length !== 1 || className[0]?.type !== "TSStringKeyword") {
        fail(`${id} requires className: string`);
      }
      const onPress = values(props.get("onPress"));
      if (
        info.kind === "action" &&
        (onPress.length !== 1 || onPress[0]?.type !== "TSFunctionType")
      ) {
        fail(`${id} requires onPress`);
      }
      if (
        info.kind !== "content" &&
        (aria?.optional !== false ||
          aria.typeAnnotation?.typeAnnotation.type !== "TSStringKeyword") &&
        (children?.optional !== false ||
          children.typeAnnotation?.typeAnnotation.type !== "TSStringKeyword")
      ) {
        fail(`${id} must require aria-label without visible children`);
      }
      for (const [key, prop] of props) {
        if (typeof key !== "string" || !prop.typeAnnotation) {
          continue;
        }
        const options = values(prop);
        if (
          /^(onClick|onTap|onChange|onChangeText|is[A-Z].*|label|title|content|color|appearance|density|asChild|render|accessibilityLabel)$/.test(
            key,
          ) ||
          (options.some((option) => option.type === "TSStringKeyword") &&
            ![
              "children",
              "className",
              "aria-label",
              "aria-description",
              "accessibilityHint",
              "testID",
              "value",
              "defaultValue",
            ].includes(key))
        ) {
          fail(`${id}: invalid prop ${key}`);
        }
        if (key === "variant" || key === "tone" || key === "size") {
          const previous = choices.get(key);
          const allowed = previous instanceof Set ? previous : new Set<string>();
          choices.set(key, allowed);
          for (const variant of options) {
            if (
              variant.type !== "TSLiteralType" ||
              variant.literal.type !== "Literal" ||
              typeof variant.literal.value !== "string" ||
              !validChoice(name, key, variant.literal.value)
            ) {
              fail(`${id}: invalid ${key}`);
            } else {
              allowed.add(variant.literal.value);
            }
          }
        } else if (options.length === 1 && options[0]?.type === "TSBooleanKeyword") {
          choices.set(key, "boolean");
        }
      }
    }
  }
  return domains;
}

function checkImplementation(
  program: Program,
  name: string,
  component: Component,
  axes: Map<string, string[]>,
  fail: (message: string) => void,
) {
  const parts = new Set<string>();
  const types = new Set<string>();
  const slots = new Map<string, Map<string, JSXAttribute["value"]>>();
  new Visitor({
    TSTypeReference(node) {
      if (node.typeName.type === "Identifier") {
        types.add(node.typeName.name);
      }
    },
    JSXOpeningElement(node) {
      const attrs = node.attributes.filter((attr) => attr.type === "JSXAttribute");
      const slot = attrs.find(
        (attr) => attr.name.type === "JSXIdentifier" && attr.name.name === "data-slot",
      );
      if (slot?.value?.type === "Literal" && typeof slot.value.value === "string") {
        slots.set(
          slot.value.value,
          new Map(
            attrs.map((attr) => [
              attr.name.type === "JSXIdentifier" ? attr.name.name : "",
              attr.value,
            ]),
          ),
        );
      }
    },
    VariableDeclarator(node) {
      if (
        node.id.type === "Identifier" &&
        node.id.name === name &&
        node.init?.type === "ObjectExpression"
      ) {
        for (const prop of node.init.properties) {
          if (prop.type === "Property" && prop.key.type === "Identifier") {
            parts.add(prop.key.name);
          }
        }
      }
    },
  }).visit(program);
  const names = Object.keys(component.parts);
  if (
    slots.size !== names.length ||
    ((parts.size > 0 || names.length > 1) &&
      (parts.size !== names.length || names.some((part) => !parts.has(part))))
  ) {
    fail("compound parts differ from registry");
  }
  for (const [part, info] of Object.entries(component.parts)) {
    const id = `${name}${part}Props`;
    const slot = `${slug(name)}-${slug(part)}`;
    const attrs = slots.get(slot);
    if (!types.has(id)) {
      fail(`missing part type ${id}`);
    }
    if (!attrs?.has("className")) {
      fail(`${slot} must set data-slot and className`);
    }
    for (const attr of attrs?.keys() ?? []) {
      if (
        attr.startsWith("data-") &&
        attr !== "data-slot" &&
        !Object.hasOwn(info.states, attr.slice(5))
      ) {
        fail(`${slot} has unregistered state ${attr}`);
      }
    }
    for (const state of Object.keys(info.states)) {
      if (!attrs?.has(`data-${state}`)) {
        fail(`${slot} needs data-${state}`);
      }
    }
    const recipe = recipeName(part);
    const value = attrs?.get("className");
    const call = value?.type === "JSXExpressionContainer" ? value.expression : undefined;
    if (
      call?.type !== "CallExpression" ||
      call.callee.type !== "Identifier" ||
      call.callee.name !== "cn"
    ) {
      fail(`${slot} must merge className with cn`);
      continue;
    }
    const last = call.arguments.at(-1);
    if (last?.type !== "Identifier" || last.name !== "className") {
      fail(`${slot} must merge className last`);
    }
    const invocation = call.arguments.find(
      (arg) =>
        arg.type === "CallExpression" &&
        arg.callee.type === "Identifier" &&
        arg.callee.name === recipe,
    );
    if (invocation?.type !== "CallExpression") {
      fail(`${slot} must use the ${recipe} recipe`);
      continue;
    }
    const options = properties(invocation.arguments[0]);
    for (const key of axes.get(recipe) ?? []) {
      const arg = options.get(key);
      if (arg?.type !== "Identifier" || arg.name !== key) {
        fail(`${slot} must forward ${key} to ${recipe}`);
      }
    }
  }
}

function checkPlatform(
  program: Program,
  file: string,
  docs: string,
  fail: (reason: string) => void,
) {
  const compose = new Map<string, string>();
  const swift = new Set<string>();
  for (const node of program.body) {
    if (node.type !== "ImportDeclaration") {
      continue;
    }
    for (const spec of node.specifiers) {
      if (spec.type !== "ImportSpecifier" || spec.imported.type !== "Identifier") {
        continue;
      }
      if (node.source.value === "@expo/ui/jetpack-compose") {
        compose.set(spec.local.name, spec.imported.name);
      }
      if (node.source.value === "@expo/ui/swift-ui" && spec.imported.name === "Host") {
        swift.add(spec.local.name);
      }
    }
  }
  const parents: string[] = [];
  new Visitor({
    TSPropertySignature(node) {
      if (
        node.key.type === "Identifier" &&
        !(
          file.endsWith(".web.tsx") &&
          node.key.name === "render" &&
          /\brender\b/i.test(docs) &&
          /\bweb\b/i.test(docs)
        )
      ) {
        fail(`undocumented platform prop ${node.key.name}`);
      }
    },
    JSXElement(node) {
      const { name, attributes } = node.openingElement;
      const tag = name.type === "JSXIdentifier" ? name.name : "";
      const attr = (key: string) =>
        attributes.some(
          (item) =>
            item.type === "JSXAttribute" &&
            item.name.type === "JSXIdentifier" &&
            item.name.name === key &&
            item.value?.type === "JSXExpressionContainer",
        );
      if (swift.has(tag) && !attr("preferredColorScheme")) {
        fail("SwiftUI Host needs preferredColorScheme");
      }
      const control = compose.get(tag);
      if (control && control !== "Host" && control !== "Text") {
        if (parents.at(-1) !== "Host") {
          fail(`${tag} must be a direct child of Compose Host`);
        }
        if (!attr("colors")) {
          fail(`${tag} needs token colors`);
        }
        if (
          node.children.some((child) =>
            child.type === "JSXText"
              ? child.value.trim() !== ""
              : child.type !== "JSXElement" ||
                child.openingElement.name.type !== "JSXIdentifier" ||
                compose.get(child.openingElement.name.name) !== "Text",
          )
        ) {
          fail("Compose slot content must use Text");
        }
      }
      parents.push(control ?? "");
    },
    "JSXElement:exit"() {
      parents.pop();
    },
  }).visit(program);
}

export async function checkSource(
  root: string,
  name: string,
  component: Component,
  docs: string,
  read: (file: string) => string,
): Promise<string[]> {
  const prefix = stem(name);
  const { sources } = entryFiles(root, name);
  const errors: string[] = [];
  const fail = (file: string, message: string) => {
    errors.push(`${name}: ${file}: ${message}`);
  };
  const types = `${prefix}.types.ts`;
  const domains = checkTypes(parse(types, read(types)), name, component, (message) =>
    fail(types, message),
  );
  const recipes = await checkRecipes(root, name, domains, sources, component.contrast);
  errors.push(...recipes.errors);
  for (const file of sources) {
    const program = parse(file, read(file));
    const report = (message: string) => fail(file, message);
    checkImplementation(program, name, component, recipes.axes, report);
    if (file !== `${prefix}.tsx`) {
      checkPlatform(program, file, docs, report);
    }
  }
  return errors;
}
