import type { Program } from "oxc-parser";

function barrelRuntimeModules(program: Program): Map<string, string[]> {
  const modules = new Map<string, string[]>();
  for (const node of program.body) {
    if (node.type !== "ExportNamedDeclaration" || node.exportKind === "type" || !node.source) {
      continue;
    }
    const moduleName = node.source.value;
    for (const specifier of node.specifiers) {
      if (specifier.exportKind === "type") {
        continue;
      }
      const name =
        specifier.exported.type === "Identifier"
          ? specifier.exported.name
          : specifier.exported.value;
      const list = modules.get(moduleName) ?? [];
      list.push(name);
      modules.set(moduleName, list);
    }
  }
  return modules;
}

export function uniqueNames(source: string, names: string[]): Set<string> {
  const result = new Set<string>();
  for (const name of names) {
    if (result.has(name)) {
      throw new Error(`${source}: duplicate name ${name}`);
    }
    result.add(name);
  }
  return result;
}

export type Scope = "wallet" | "shell";

export function classifyOutgoing(
  markdown: string,
  program: Program,
): { outgoing: ReadonlyMap<string, Scope>; shellModules: ReadonlySet<string> } {
  const modules = barrelRuntimeModules(program);
  const section = /### R4\.[\s\S]*?(?=\n### |\n## |$)/.exec(markdown)?.[0];
  if (section === undefined) {
    throw new Error("RFC 0005 R4 section is missing");
  }
  const outgoing = new Map<string, Scope>();
  function step(scope: Scope, sentence: string | undefined, proseModules: string[]) {
    if (!sentence) {
      throw new Error(`RFC 0005 R4 ${scope} step is missing or malformed`);
    }
    const names = [...sentence.matchAll(/`[^`]+`/g)].map(([token]) => token.slice(1, -1));
    if (names.length === 0) {
      throw new Error(`RFC 0005 R4 ${scope} names are missing`);
    }
    const selected = new Set(proseModules);
    for (const name of uniqueNames("RFC 0005 R4", names)) {
      const moduleName = [...modules].find(([, exports]) => exports.includes(name))?.[0];
      if (moduleName === undefined) {
        throw new Error(`RFC 0005 R4 outgoing name ${name} is not a barrel export`);
      }
      selected.add(moduleName);
    }
    for (const moduleName of selected) {
      const exports = modules.get(moduleName);
      if (!exports) {
        throw new Error(`RFC 0005 R4 outgoing module ${moduleName} is not exported by the barrel`);
      }
      for (const name of exports) {
        if (outgoing.has(name)) {
          throw new Error(`RFC 0005 R4: duplicate outgoing name ${name}`);
        }
        outgoing.set(name, scope);
      }
    }
    return selected;
  }
  step("wallet", /^1\. ([^.]+)\./m.exec(section)?.[1], ["./generated/asset-logos.gen"]);
  const shellModules = step("shell", /^2\. ([^.]+)\./m.exec(section)?.[1], [
    "./platform/tab-bar-accessory",
    "./platform/leave-guard",
    "./platform/floating-tab-bar-inset",
    "./scroll/scroll-chrome",
    "./scroll/scroll-to-top",
    "./scroll/scroll-to-top-scope",
    "./gestures/shell-gesture-blocker",
    "./gestures/shell-gesture-context",
    "./gestures/use-shell-gesture-blocker",
    "./gestures/pager-gesture-context",
    "./components/tab-page",
    "./components/top-bar-geometry",
    "./components/top-bar-scroll",
    "./components/sheet-header",
    "./primitives/sheet-title",
  ]);
  // Only the chrome bindings leave these mixed modules.
  for (const [moduleName, name] of [
    ["./primitives/blur-target", "ChromeBlurTargetProvider"],
    ["./primitives/blur-target-context", "useChromeBlurTarget"],
  ] as const) {
    if (!modules.get(moduleName)?.includes(name)) {
      throw new Error(`#72 shell export ${name} is missing from the barrel`);
    }
    outgoing.set(name, "shell");
  }
  return { outgoing, shellModules };
}
