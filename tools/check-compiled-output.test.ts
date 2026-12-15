import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vite-plus/test";

import { needsUseClient } from "../packages/ui/scripts/client-directive.ts";
import { checkCompiledOutput, hasCompilerMemoCache } from "./check-compiled-output.ts";

describe("needsUseClient", () => {
  it("marks hook and component modules as client modules", () => {
    expect(
      needsUseClient(
        'import { useState } from "react";\nexport function useX(): number { return useState(0)[0]; }\n',
        "x.ts",
      ),
    ).toBe(true);
    expect(needsUseClient("export function Button(): null { return null; }\n", "x.tsx")).toBe(true);
  });

  it("marks a default-exported component as a client module", () => {
    expect(
      needsUseClient("export default function Button(): null { return null; }\n", "x.tsx"),
    ).toBe(true);
    expect(needsUseClient("export default Button;\n", "x.tsx")).toBe(true);
  });

  it("exempts only the root src/index.ts", () => {
    const source = "export function Button(): null { return null; }\n";
    expect(needsUseClient(source, "src/index.ts")).toBe(false);
    expect(needsUseClient(source, "/repo/packages/ui/src/index.ts")).toBe(false);
    expect(needsUseClient(source, "src/primitives/index.ts")).toBe(true);
  });

  it("leaves pure modules and barrels unmarked", () => {
    expect(needsUseClient("export const answer = 42;\n", "x.ts")).toBe(false);
    expect(needsUseClient("export { formatCount } from './format';\n", "index.ts")).toBe(false);
  });
});

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

const write = (root: string, path: string, content: string): void => {
  const file = join(root, path);
  mkdirSync(join(file, ".."), { recursive: true });
  writeFileSync(file, content);
};

function outputFixture(): string {
  const root = mkdtempSync(join(tmpdir(), "compiled-output-"));
  roots.push(root);
  write(root, "packages/ui/src/index.ts", "export const answer = 42;\n");
  write(root, "packages/ui/dist/web/index.mjs", "export const answer = 42;\n");
  write(root, "packages/ui/dist/native/index.js", "export const answer = 42;\n");
  write(root, "packages/ui/src/compiler-probe.test.tsx", "export {};\n");
  write(root, "packages/ui/src/compiler-probe.native.test.tsx", "export {};\n");
  return root;
}

describe("hasCompilerMemoCache", () => {
  it("requires the imported runtime c binding to be called", () => {
    expect(
      hasCompilerMemoCache(
        'import { c as _c } from "react/compiler-runtime";\nconst cache = _c(1);\n',
      ),
    ).toBe(true);
    expect(
      hasCompilerMemoCache('import { c } from "react/compiler-runtime";\nconst cache = 1;\n'),
    ).toBe(false);
    expect(hasCompilerMemoCache('import "react/compiler-runtime";\n')).toBe(false);
  });
});

describe("checkCompiledOutput", () => {
  it("fails component output with no compiler import or an uncalled import", () => {
    const root = outputFixture();
    write(root, "packages/ui/src/button.tsx", "export function Button(): null { return null; }\n");
    write(
      root,
      "packages/ui/dist/web/button.mjs",
      '"use client";\nexport function Button() { return null; }\n',
    );
    write(root, "packages/ui/src/link.tsx", "export function Link(): null { return null; }\n");
    write(
      root,
      "packages/ui/dist/web/link.mjs",
      '"use client";\nimport "react/compiler-runtime";\nexport function Link() { return null; }\n',
    );
    const errors = checkCompiledOutput(root, {});
    expect(errors.filter((error) => error.includes("memo-cache call"))).toHaveLength(2);
  });

  it("rejects an empty allowlist reason and a missing stale entry", () => {
    const root = outputFixture();
    expect(checkCompiledOutput(root, { "dist/web/index.mjs": "" })[0]).toContain(
      "must state a reason",
    );
    expect(checkCompiledOutput(root, { "dist/web/missing.mjs": "reason" })[0]).toContain(
      "names a missing file",
    );
  });

  it("rejects a stale allowlist entry whose output now has a cache call", () => {
    const root = outputFixture();
    write(
      root,
      "packages/ui/dist/web/index.mjs",
      'import { c } from "react/compiler-runtime";\nconst cache = c(1);\nexport const answer = 42;\n',
    );
    expect(checkCompiledOutput(root, { "dist/web/index.mjs": "reason" })[0]).toContain(
      "now has a memo-cache call",
    );
  });

  it("rejects a root barrel starting with use client", () => {
    const root = outputFixture();
    write(root, "packages/ui/dist/web/index.mjs", '"use client";\nexport const answer = 42;\n');
    expect(checkCompiledOutput(root, {}).join("\n")).toContain(
      'dist/web/index.mjs: root barrel must not start with "use client"',
    );
  });

  it("checks a nested index chunk like any other output", () => {
    const root = outputFixture();
    write(
      root,
      "packages/ui/src/primitives/index.ts",
      "export function Button(): null { return null; }\n",
    );
    write(
      root,
      "packages/ui/dist/web/primitives/index.mjs",
      '"use client";\nexport function Button() { return null; }\n',
    );
    expect(checkCompiledOutput(root, {}).join("\n")).toContain(
      "dist/web/primitives/index.mjs: component/hook source compiled without a memo-cache call",
    );
  });
});
