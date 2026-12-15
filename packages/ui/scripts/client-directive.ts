import { parseSync } from "oxc-parser";

type AstNode = {
  type?: string;
  name?: unknown;
  [key: string]: unknown;
};

const isAstNode = (value: unknown): value is AstNode =>
  typeof value === "object" && value !== null && "type" in value && typeof value.type === "string";
const childNode = (value: unknown): AstNode | undefined => (isAstNode(value) ? value : undefined);
const childNodes = (value: unknown): AstNode[] | undefined =>
  Array.isArray(value) ? value.filter(isAstNode) : undefined;

const walk = (node: unknown, visit: (node: AstNode) => void): void => {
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
};

const isHookName = (name: string): boolean => name === "use" || /^use[A-Z]/.test(name);
const isComponentName = (name: string): boolean => /^(?=.*[a-z])[A-Z][A-Za-z0-9]*$/.test(name);

function exportedValueName(node: AstNode): string | undefined {
  const declaration = childNode(node["declaration"]);
  if (declaration?.type === "FunctionDeclaration" || declaration?.type === "ClassDeclaration") {
    const id = childNode(declaration["id"]);
    return typeof id?.name === "string" ? id.name : undefined;
  }
  if (declaration?.type === "VariableDeclaration") {
    const declarations = childNodes(declaration["declarations"]);
    const [first] = declarations ?? [];
    const id = childNode(first?.["id"]);
    if (
      (declarations ?? []).length === 1 &&
      id?.type === "Identifier" &&
      typeof id.name === "string"
    ) {
      return id.name;
    }
  }
  return undefined;
}

const isRootIndex = (filename: string): boolean => {
  const normalized = filename.replaceAll("\\", "/");
  return normalized === "src/index.ts" || normalized.endsWith("/src/index.ts");
};

export function needsUseClient(source: string, filename: string): boolean {
  if (isRootIndex(filename)) {
    return false;
  }
  const { program } = parseSync(filename, source);
  let needed = false;
  walk(program, (node) => {
    if (needed) {
      return;
    }
    if (node.type === "CallExpression") {
      const callee = childNode(node["callee"]);
      if (
        callee?.type === "Identifier" &&
        typeof callee.name === "string" &&
        (callee.name === "createContext" || isHookName(callee.name))
      ) {
        needed = true;
        return;
      }
      if (callee?.type === "MemberExpression") {
        const property = childNode(callee["property"]);
        if (property?.type === "Identifier" && property.name === "createContext") {
          needed = true;
          return;
        }
      }
    }
    if (node.type === "ExportNamedDeclaration") {
      const name = exportedValueName(node);
      if (name !== undefined && isComponentName(name)) {
        needed = true;
        return;
      }
      for (const specifier of childNodes(node["specifiers"]) ?? []) {
        const local = childNode(specifier["local"]);
        if (
          local?.type === "Identifier" &&
          typeof local.name === "string" &&
          isComponentName(local.name)
        ) {
          needed = true;
          return;
        }
      }
    }
    if (node.type === "ExportDefaultDeclaration") {
      const declaration = childNode(node["declaration"]);
      if (
        declaration?.type === "Identifier" &&
        typeof declaration.name === "string" &&
        isComponentName(declaration.name)
      ) {
        needed = true;
        return;
      }
      const id = childNode(declaration?.["id"]);
      if (typeof id?.name === "string" && isComponentName(id.name)) {
        needed = true;
      }
    }
  });
  return needed;
}

export function definesComponentOrHook(source: string, filename: string): boolean {
  const { program } = parseSync(filename, source);
  let found = false;
  walk(program, (node) => {
    if (found) {
      return;
    }
    if (node.type === "FunctionDeclaration") {
      const id = childNode(node["id"]);
      if (typeof id?.name === "string" && (isComponentName(id.name) || /^use[A-Z]/.test(id.name))) {
        found = true;
      }
    } else if (node.type === "VariableDeclarator") {
      const id = childNode(node["id"]);
      const init = childNode(node["init"]);
      if (
        typeof id?.name === "string" &&
        (isComponentName(id.name) || /^use[A-Z]/.test(id.name)) &&
        (init?.type === "ArrowFunctionExpression" || init?.type === "FunctionExpression")
      ) {
        found = true;
      }
    }
  });
  return found;
}
