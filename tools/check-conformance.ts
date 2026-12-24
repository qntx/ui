import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { parseSync, Visitor } from "oxc-parser";

import { scanClasses } from "./check-classnames";
import { checkGroundTruth, splitVariants } from "./class-ground-truth";

const slug = (name: string) => name.replaceAll(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
const stem = (name: string) => `packages/ui/src/components/${slug(name)}`;

function parse(file: string, text: string) {
  const { program, errors } = parseSync(file, text);
  const [error] = errors;
  if (error) {
    throw new Error(`${file}: ${error.message}`);
  }
  return program;
}

export async function checkRecipes(
  root: string,
  name: string,
  parts: ReadonlyArray<string>,
  files: ReadonlyArray<string>,
): Promise<string[]> {
  const styles = `${stem(name)}.styles.ts`;
  const path = join(root, styles);
  if (!existsSync(path)) {
    return [`${name}: missing slot recipes at ${styles}`];
  }
  const errors: string[] = [];
  const fail = (reason: string) => errors.push(`${name}: ${styles}: ${reason}`);
  const program = parse(styles, readFileSync(path, "utf8"));
  const required = new Map(
    parts.map((part) => [part.charAt(0).toLowerCase() + part.slice(1), part]),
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
