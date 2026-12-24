import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { parseSync, Visitor } from "oxc-parser";
import type { Program, TSType, TSPropertySignature, JSXAttribute } from "oxc-parser";

import { core } from "../packages/ui-tokens/src/build";
import { colorStem } from "../packages/ui-tokens/src/emit/shared";
import { scanClasses } from "./check-classnames";
import { checkGroundTruth, splitVariants, utilityFamily } from "./class-ground-truth";
import type { Component } from "./component-registry";
import { slug } from "./component-registry";

export const stem = (name: string): string => `packages/ui/src/components/${slug(name)}`;

export function parse(file: string, text: string): Program {
  const { program, errors } = parseSync(file, text);
  const [error] = errors;
  if (error) {
    throw new Error(`${file}: ${error.message}`);
  }
  return program;
}

const recipeName = (part: string) => part.charAt(0).toLowerCase() + part.slice(1);

async function checkRecipes(
  root: string,
  name: string,
  parts: ReadonlyArray<string>,
  files: ReadonlyArray<string>,
  contrast: Component["contrast"],
): Promise<string[]> {
  const styles = `${stem(name)}.styles.ts`;
  const path = join(root, styles);
  if (!existsSync(path)) {
    return [`${name}: missing slot recipes at ${styles}`];
  }
  const errors: string[] = [];
  const fail = (reason: string) => errors.push(`${name}: ${styles}: ${reason}`);
  const program = parse(styles, readFileSync(path, "utf8"));
  const required = new Map(parts.map((part) => [recipeName(part), part]));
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
      if (!required.delete(id.name)) {
        fail(`unexpected slot recipe ${id.name}`);
      }
      calls.add(init.start);
      const [, config] = init.arguments;
      if (config && config.type !== "ObjectExpression") {
        fail(`${id.name}: use a literal cva config`);
      }
    }
  }
  for (const part of required.values()) {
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
        (key === "variant" || key === "size" || key === "tone") &&
        node.value.type === "ObjectExpression"
      ) {
        for (const item of node.value.properties) {
          if (item.type !== "Property") {
            continue;
          }
          const choice =
            item.key.type === "Identifier"
              ? item.key.name
              : item.key.type === "Literal"
                ? item.key.value
                : undefined;
          if (typeof choice !== "string" || !validChoice(name, key, choice)) {
            fail(`invalid ${key} recipe value`);
          }
        }
      }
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
  return errors;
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
      const className = props.get("className")?.typeAnnotation?.typeAnnotation;
      if (!className || className.type !== "TSStringKeyword") {
        fail(`${id} requires className: string`);
      }
      if (
        info.kind === "action" &&
        props.get("onPress")?.typeAnnotation?.typeAnnotation.type !== "TSFunctionType"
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
        const value = resolve(prop.typeAnnotation.typeAnnotation);
        if (
          /^(onClick|onTap|onChange|onChangeText|is[A-Z].*|label|title|content|color|appearance|density|asChild|render|accessibilityLabel)$/.test(
            key,
          ) ||
          (value.type === "TSStringKeyword" &&
            ![
              "children",
              "className",
              "aria-label",
              "aria-description",
              "value",
              "defaultValue",
            ].includes(key))
        ) {
          fail(`${id}: invalid prop ${key}`);
        }
        if (key === "variant" || key === "tone" || key === "size") {
          const values = value.type === "TSUnionType" ? value.types : [value];
          for (const variant of values) {
            if (
              variant.type !== "TSLiteralType" ||
              variant.literal.type !== "Literal" ||
              typeof variant.literal.value !== "string" ||
              !validChoice(name, key, variant.literal.value)
            ) {
              fail(`${id}: invalid ${key}`);
            }
          }
        }
      }
    }
  }
}

function checkImplementation(
  program: Program,
  name: string,
  component: Component,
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
    JSXText(node) {
      if (node.value.trim()) {
        fail("literal copy in JSX");
      }
    },
    JSXExpressionContainer(node) {
      if (node.expression.type === "Literal" && typeof node.expression.value === "string") {
        fail("literal copy in JSX");
      }
    },
    JSXAttribute(node) {
      if (
        node.name.type === "JSXIdentifier" &&
        /^(title|label|aria-label|accessibilityLabel|placeholder|alt|accessibilityHint)$/.test(
          node.name.name,
        ) &&
        node.value?.type === "Literal"
      ) {
        fail("literal accessibility copy");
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
    if (
      !call.arguments.some(
        (arg) =>
          arg.type === "CallExpression" &&
          arg.callee.type === "Identifier" &&
          arg.callee.name === recipe,
      )
    ) {
      fail(`${slot} must use the ${recipe} recipe`);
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
    JSXText(node) {
      if (node.value.trim()) {
        fail("literal copy in JSX");
      }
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
  const platforms = ["web", "native", "ios", "android"]
    .map((key) => `${prefix}.${key}.tsx`)
    .filter((file) => existsSync(join(root, file)));
  const errors = await checkRecipes(
    root,
    name,
    Object.keys(component.parts),
    [`${prefix}.tsx`, ...platforms],
    component.contrast,
  );
  const fail = (file: string, message: string) => {
    errors.push(`${name}: ${file}: ${message}`);
  };
  const types = `${prefix}.types.ts`;
  checkTypes(parse(types, read(types)), name, component, (message) => fail(types, message));
  const source = `${prefix}.tsx`;
  checkImplementation(parse(source, read(source)), name, component, (message) =>
    fail(source, message),
  );
  for (const file of platforms) {
    checkPlatform(parse(file, read(file)), file, docs, (reason) => fail(file, reason));
  }

  return errors;
}
