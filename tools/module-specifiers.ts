/**
 * One AST-based module-specifier scanner shared by the source and dist guards. It returns static
 * imports, re-exports, dynamic imports and CommonJS requires whose argument is a string literal or
 * a substitution-free template literal.
 */
import { parseSync } from "oxc-parser";

export type AstNode = {
  type?: string;
  name?: unknown;
  value?: unknown;
  start?: number;
  [key: string]: unknown;
};

export type ModuleSpecifierRow = {
  readonly spec: string;
  readonly start: number;
  readonly typeOnly: boolean;
  readonly names: string[];
  readonly kind: "import" | "export" | "dynamic-import" | "require";
  readonly node: AstNode;
};

const isAstNode = (value: unknown): value is AstNode =>
  typeof value === "object" && value !== null && typeof (value as AstNode).type === "string";

function walk(node: unknown, visit: (node: AstNode) => void): void {
  if (Array.isArray(node)) {
    for (const child of node) {
      walk(child, visit);
    }
    return;
  }
  if (!isAstNode(node)) {
    return;
  }
  visit(node);
  for (const value of Object.values(node)) {
    walk(value, visit);
  }
}

function literalSpecifier(node: AstNode | undefined): string | undefined {
  if (node?.type === "Literal" && typeof node.value === "string") {
    return node.value;
  }
  if (node?.type !== "TemplateLiteral") {
    return undefined;
  }
  const expressions = node["expressions"] as unknown[] | undefined;
  const quasis = node["quasis"] as AstNode[] | undefined;
  if ((expressions ?? []).length > 0 || quasis?.length !== 1) {
    return undefined;
  }
  const value = quasis[0]?.value as AstNode | undefined;
  return typeof value?.["cooked"] === "string" ? value["cooked"] : undefined;
}

function importedName(specifier: AstNode): string | undefined {
  const imported = specifier["imported"] as AstNode | undefined;
  return typeof imported?.name === "string"
    ? imported.name
    : typeof imported?.value === "string"
      ? imported.value
      : undefined;
}

function exportLocalName(specifier: AstNode): string | undefined {
  const local = specifier["local"] as AstNode | undefined;
  return typeof local?.name === "string" ? local.name : undefined;
}

function row(
  node: AstNode,
  spec: string,
  kind: ModuleSpecifierRow["kind"],
  typeOnly = false,
  names: string[] = [],
): ModuleSpecifierRow {
  return { spec, start: node.start ?? 0, typeOnly, names, kind, node };
}

/** Every literal module specifier in an already parsed program. */
export function moduleSpecifiersInProgram(program: unknown): ModuleSpecifierRow[] {
  const rows: ModuleSpecifierRow[] = [];
  walk(program, (node) => {
    if (node.type === "ImportDeclaration") {
      const spec = literalSpecifier(node["source"] as AstNode | undefined);
      if (spec !== undefined) {
        rows.push(
          row(
            node,
            spec,
            "import",
            node["importKind"] === "type",
            ((node["specifiers"] as AstNode[] | undefined) ?? [])
              .map(importedName)
              .filter((name) => name !== undefined),
          ),
        );
      }
      return;
    }
    if (node.type === "ExportNamedDeclaration" || node.type === "ExportAllDeclaration") {
      const spec = literalSpecifier(node["source"] as AstNode | undefined);
      if (spec !== undefined) {
        rows.push(
          row(
            node,
            spec,
            "export",
            node["exportKind"] === "type",
            ((node["specifiers"] as AstNode[] | undefined) ?? [])
              .map(exportLocalName)
              .filter((name) => name !== undefined),
          ),
        );
      }
      return;
    }
    if (node.type === "ImportExpression") {
      const spec = literalSpecifier(node["source"] as AstNode | undefined);
      if (spec !== undefined) {
        rows.push(row(node, spec, "dynamic-import"));
      }
      return;
    }
    if (node.type !== "CallExpression") {
      return;
    }
    const callee = node["callee"] as AstNode | undefined;
    if (callee?.type !== "Identifier" || callee.name !== "require") {
      return;
    }
    const [argument] = (node["arguments"] as AstNode[] | undefined) ?? [];
    const spec = literalSpecifier(argument);
    if (spec !== undefined) {
      rows.push(row(node, spec, "require"));
    }
  });
  return rows;
}

/** Every literal module specifier of one source file. */
export function scanModuleSpecifiers(filename: string, source: string): ModuleSpecifierRow[] {
  const lang = /\.jsx?$/.test(filename) ? "jsx" : "ts";
  const { program, errors } = parseSync(filename, source, { lang, sourceType: "unambiguous" });
  if (errors.length > 0) {
    throw new Error(`${filename}: ${errors[0]?.message ?? "could not parse source"}`);
  }
  return moduleSpecifiersInProgram(program);
}
