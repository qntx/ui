import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vite-plus/test";

import { checkBoundaries } from "./check-boundaries.ts";

const roots: string[] = [];

function fixture(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "boundary-fixture-"));
  roots.push(root);
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(join(root, path, ".."), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe("checkBoundaries", () => {
  it("flags a component that merges through the imported core cn", () => {
    const root = fixture({
      "packages/ui/package.json": JSON.stringify({ dependencies: {}, peerDependencies: {} }),
      "packages/ui/src/widget.tsx":
        'import { cn } from "./cn";\nexport function Widget(): string { return cn("a", "b"); }\n',
    });
    expect(checkBoundaries(root).map((violation) => violation.rule)).toContain(
      "consumer-class-merge",
    );
  });

  it("flags forbidden meowl imports", () => {
    const root = fixture({
      "packages/ui/package.json": JSON.stringify({ dependencies: {}, peerDependencies: {} }),
      "packages/ui/src/widget.ts": 'import x from "@meowl/ui";\nexport const y = x;\n',
    });
    expect(checkBoundaries(root).map((violation) => violation.rule)).toContain("forbidden-import");
  });

  it("flags a native-only re-export in shared source", () => {
    const root = fixture({
      "packages/ui/package.json": JSON.stringify({ dependencies: {}, peerDependencies: {} }),
      "packages/ui/src/probe.ts": 'export { View } from "react-native";\n',
    });
    expect(checkBoundaries(root).map((violation) => violation.rule)).toContain(
      "platform-isolation",
    );
  });

  it("flags a native-only dynamic import in shared source", () => {
    const root = fixture({
      "packages/ui/package.json": JSON.stringify({ dependencies: {}, peerDependencies: {} }),
      "packages/ui/src/probe.ts":
        'export function load(): unknown { return import("react-native"); }\n',
    });
    expect(checkBoundaries(root).map((violation) => violation.rule)).toContain(
      "platform-isolation",
    );
  });
});
