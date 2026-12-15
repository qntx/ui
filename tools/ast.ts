export type AstNode = {
  type: string;
  name?: unknown;
  value?: unknown;
  start?: number;
  [key: string]: unknown;
};

export const isAstNode = (value: unknown): value is AstNode =>
  typeof value === "object" && value !== null && typeof (value as AstNode).type === "string";

export function walkAst(node: unknown, visit: (node: AstNode) => void): void {
  if (Array.isArray(node)) {
    for (const child of node) {
      walkAst(child, visit);
    }
    return;
  }
  if (!isAstNode(node)) {
    return;
  }
  visit(node);
  for (const value of Object.values(node)) {
    walkAst(value, visit);
  }
}
