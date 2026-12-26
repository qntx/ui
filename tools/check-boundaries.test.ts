import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vite-plus/test";

import { checkBoundaries } from "./check-boundaries.ts";

const roots: string[] = [];
const barrel = "packages/ui/src/index.ts";
const rfc = "docs/rfc/0005-rebuild.md";
const source = (path: string) => readFileSync(join(import.meta.dirname, "..", path), "utf8");
const pager = "packages/ui/src/gestures/pager-gesture-context.ts";
const readPager = 'import { PagerGestureContext } from "../gestures/pager-gesture-context";';

function git(root: string, ...args: string[]) {
  execFileSync("git", args, { cwd: root, stdio: "pipe", timeout: 10_000 });
}

function commitBase(root: string) {
  git(root, "add", ".");
  git(
    root,
    "-c",
    "user.name=Fixture",
    "-c",
    "user.email=fixture@example.invalid",
    "commit",
    "-qm",
    "test: baseline",
  );
  git(root, "update-ref", "refs/remotes/origin/main", "HEAD");
}

function fixture(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "boundary-fixture-"));
  roots.push(root);
  for (const [path, text] of Object.entries({
    [rfc]: source(rfc),
    [barrel]: source(barrel),
    ...files,
  })) {
    mkdirSync(join(root, path, ".."), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  git(root, "init", "-q");
  commitBase(root);
  return root;
}

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe("checkBoundaries", () => {
  it("distinguishes retained controls from outgoing shell modules", () => {
    const control = "packages/ui/src/primitives/probe.ts";
    const root = fixture({
      "packages/ui/package.json": JSON.stringify({ dependencies: { react: "*" } }),
      [pager]: source(pager),
      "packages/ui/src/primitives/slider.native.tsx": `import type {} from "./slider.types";\n${readPager}`,
      "packages/ui/src/primitives/slider.web.tsx": 'import type {} from "./slider.types";',
      "packages/ui/src/gestures/shell-gesture-context.ts": "export {};",
      "packages/ui/src/gestures/helper.ts": "export {};",
      "packages/ui/src/primitives/blur-target-context.ts":
        "export const useBlurTarget = () => null;",
    });
    writeFileSync(join(root, "packages/ui/src/gestures/shell-gesture-context.ts"), readPager);
    writeFileSync(
      join(root, control),
      'import "../gestures/helper";\nimport { useBlurTarget } from "./blur-target-context";',
    );
    expect(checkBoundaries(root)).toStrictEqual([]);
    writeFileSync(join(root, control), readPager);
    expect(checkBoundaries(root)).toStrictEqual(
      ["web", "ios", "android"].map((host) => ({
        file: control,
        line: 1,
        rule: "shell-dependency",
        message: `${host}: new dependency on ${pager}`,
      })),
    );
  });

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

  it("flags a runtime dependency in ui-emoji", () => {
    const root = fixture({
      "packages/ui/package.json": JSON.stringify({ dependencies: {}, peerDependencies: {} }),
      "packages/ui-emoji/package.json": JSON.stringify({ dependencies: { "left-pad": "1.0.0" } }),
      "packages/ui-emoji/src/index.ts": "export {};\n",
    });
    expect(checkBoundaries(root).map((violation) => violation.rule)).toContain(
      "emoji-runtime-deps",
    );
  });

  it("flags an optional runtime dependency in ui-emoji", () => {
    const root = fixture({
      "packages/ui/package.json": JSON.stringify({ dependencies: {}, peerDependencies: {} }),
      "packages/ui-emoji/package.json": JSON.stringify({
        optionalDependencies: { "left-pad": "1.0.0" },
      }),
      "packages/ui-emoji/src/index.ts": "export {};\n",
    });
    expect(checkBoundaries(root).map((violation) => violation.rule)).toContain(
      "emoji-runtime-deps",
    );
  });

  it("flags a React import in ui-emoji", () => {
    const root = fixture({
      "packages/ui/package.json": JSON.stringify({ dependencies: {}, peerDependencies: {} }),
      "packages/ui-emoji/package.json": JSON.stringify({ dependencies: {} }),
      "packages/ui-emoji/src/thing.ts":
        'import { useMemo } from "react";\nexport const x = useMemo;\n',
    });
    expect(checkBoundaries(root).map((violation) => violation.rule)).toContain("emoji-react");
  });

  it("flags product-code imports in ui-emoji", () => {
    const root = fixture({
      "packages/ui/package.json": JSON.stringify({ dependencies: {}, peerDependencies: {} }),
      "packages/ui-emoji/package.json": JSON.stringify({ dependencies: {} }),
      "packages/ui-emoji/src/thing.ts":
        'import { Button } from "@qntx/ui";\nexport const x = Button;\n',
    });
    expect(checkBoundaries(root).map((violation) => violation.rule)).toContain(
      "emoji-product-code",
    );
  });

  it("flags the ui barrel pulling in ui-emoji", () => {
    const root = fixture({
      "packages/ui/package.json": JSON.stringify({ dependencies: {}, peerDependencies: {} }),
      [barrel]: `${source(barrel)}export * from "@qntx/ui-emoji";\n`,
      "packages/ui-emoji/package.json": JSON.stringify({ dependencies: {} }),
      "packages/ui-emoji/src/index.ts": "export {};\n",
    });
    expect(checkBoundaries(root).map((violation) => violation.rule)).toContain("emoji-ui-barrel");
  });
});
