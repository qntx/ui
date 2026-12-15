import { compile, __unstable__loadDesignSystem } from "@tailwindcss/node";

export const PACKAGE_ROOT = `${import.meta.dirname}/..`;

export const WEB_ENTRY = '@import "tailwindcss"; @import "./generated/tailwind.css";';
export const NATIVE_ENTRY =
  '@import "tailwindcss"; @import "uniwind"; @import "./generated/uniwind.css";';

export async function utilities(entry: string, classes: string[]): Promise<string> {
  const compiler = await compile(entry, { base: PACKAGE_ROOT, onDependency: () => undefined });
  return compiler.build(classes);
}

export async function designSystem(entry: string): ReturnType<typeof __unstable__loadDesignSystem> {
  return __unstable__loadDesignSystem(entry, { base: PACKAGE_ROOT });
}

export function declarations(css: string, cls: string): string {
  const match = new RegExp(`\\.${cls} \\{([^}]*)\\}`).exec(css);
  return match?.[1] ?? "";
}
