import { spawnSync } from "node:child_process";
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

  it("flags a runtime dependency in ui-emoji", () => {
    const root = fixture({
      "packages/ui/package.json": JSON.stringify({ dependencies: {}, peerDependencies: {} }),
      "packages/ui/src/index.ts": "export {};\n",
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
      "packages/ui/src/index.ts": "export {};\n",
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
      "packages/ui/src/index.ts": "export {};\n",
      "packages/ui-emoji/package.json": JSON.stringify({ dependencies: {} }),
      "packages/ui-emoji/src/thing.ts":
        'import { useMemo } from "react";\nexport const x = useMemo;\n',
    });
    expect(checkBoundaries(root).map((violation) => violation.rule)).toContain("emoji-react");
  });

  it("flags product-code imports in ui-emoji", () => {
    const root = fixture({
      "packages/ui/package.json": JSON.stringify({ dependencies: {}, peerDependencies: {} }),
      "packages/ui/src/index.ts": "export {};\n",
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
      "packages/ui/src/index.ts": 'export * from "@qntx/ui-emoji";\n',
      "packages/ui-emoji/package.json": JSON.stringify({ dependencies: {} }),
      "packages/ui-emoji/src/index.ts": "export {};\n",
    });
    expect(checkBoundaries(root).map((violation) => violation.rule)).toContain("emoji-ui-barrel");
  });

  // @spec EMOJI-RENDER
  it("allows ui-emoji only inside packages/ui/src/emoji and keeps root isolated", () => {
    const root = fixture({
      "packages/ui/package.json": JSON.stringify({
        dependencies: {},
        peerDependencies: { "@qntx/ui-emoji": "0.2.0-next.0" },
      }),
      "packages/ui/src/index.ts": 'export { Emoji } from "./emoji/index";\n',
      "packages/ui/src/components/widget.ts":
        'import { glyphOf } from "@qntx/ui-emoji";\nimport { Emoji } from "../emoji/index";\nexport const x = [glyphOf, Emoji];\n',
      "packages/ui/src/emoji/index.ts":
        'import { glyphOf } from "@qntx/ui-emoji";\nimport { emojiLabel } from "@qntx/ui-emoji/catalog";\nexport const Emoji = [glyphOf, emojiLabel];\n',
      "packages/ui-emoji/package.json": JSON.stringify({ dependencies: {} }),
      "packages/ui-emoji/src/index.ts": "export {};\n",
    });
    const violations = checkBoundaries(root);
    expect(
      violations.filter((violation) => violation.file === "packages/ui/src/emoji/index.ts"),
    ).toStrictEqual([]);
    expect(
      violations.some(
        (violation) =>
          violation.file === "packages/ui/src/index.ts" && violation.rule === "emoji-ui-barrel",
      ),
    ).toBe(true);
    expect(
      violations.some(
        (violation) =>
          violation.file === "packages/ui/src/components/widget.ts" &&
          violation.rule === "forbidden-import",
      ),
    ).toBe(true);
    expect(
      violations.some(
        (violation) =>
          violation.file === "packages/ui/src/components/widget.ts" &&
          violation.rule === "emoji-isolation",
      ),
    ).toBe(true);
  });

  // @spec BOUNDARY-CHECK
  it("rejects_forbidden_categories_in_both_packages", () => {
    const emptyPkg = JSON.stringify({ dependencies: {}, peerDependencies: {} });
    const has = (
      violations: ReturnType<typeof checkBoundaries>,
      file: string,
      line: number,
      rule: string,
    ): boolean =>
      violations.some(
        (violation) =>
          violation.file === file && violation.line === line && violation.rule === rule,
      );

    for (const pkg of ["packages/ui", "packages/ui-emoji"] as const) {
      const otherPkg = pkg === "packages/ui" ? "packages/ui-emoji" : "packages/ui";

      const depsRoot = fixture({
        [`${otherPkg}/package.json`]: emptyPkg,
        [`${otherPkg}/src/index.ts`]: "export {};\n",
        [`${pkg}/package.json`]: [
          "{",
          '  "dependencies": {',
          '    "@meowl/social-ui": "0.1.0",',
          '    "@ovo/core": "0.1.0",',
          '    "@qntx/social": "0.1.0",',
          '    "@qntx/ovo": "0.1.0",',
          '    "@qntx/nostr": "0.1.0",',
          '    "@qntx/wallet": "0.1.0",',
          '    "@qntx/wallet-core": "0.1.0",',
          '    "@qntx/spark": "0.1.0"',
          "  }",
          "}",
        ].join("\n"),
        [`${pkg}/src/index.ts`]: "export {};\n",
      });
      const depViolations = checkBoundaries(depsRoot);
      for (let line = 3; line <= 10; line++) {
        expect(has(depViolations, `${pkg}/package.json`, line, "forbidden-dependency")).toBe(true);
      }

      const importsRoot = fixture({
        [`${otherPkg}/package.json`]: emptyPkg,
        [`${otherPkg}/src/index.ts`]: "export {};\n",
        [`${pkg}/package.json`]: emptyPkg,
        [`${pkg}/src/probe.ts`]: [
          'import a from "@qntx/wallet";',
          'export { b } from "@ovo/core";',
          'export const c = () => import("@qntx/social");',
          'export const d = () => require("@qntx/spark");',
          "export const keep = [a, c, d];",
        ].join("\n"),
      });
      const importViolations = checkBoundaries(importsRoot);
      for (let line = 1; line <= 4; line++) {
        expect(has(importViolations, `${pkg}/src/probe.ts`, line, "forbidden-import")).toBe(true);
      }

      const vocabRoot = fixture({
        [`${otherPkg}/package.json`]: emptyPkg,
        [`${otherPkg}/src/index.ts`]: "export {};\n",
        [`${pkg}/package.json`]: emptyPkg,
        [`${pkg}/src/vocab.ts`]: [
          "export const openLightning = 1;",
          "// Meowl helper note",
          "/*",
          " * Mention Ethereum here",
          " */",
          'export const proto = "NIP-05";',
          'export const ref = "nip27";',
          'export const keys = ["npub", "nsec", "imeta", "sats", "BTC", "ETH", "Bitcoin", "ovo", "Nostr"];',
        ].join("\n"),
        [`${pkg}/src/clean.ts`]: [
          "export const method = 1;",
          "export const whether = 2;",
          "export const together = 3;",
          "export const provoke = 4;",
          "export const satisfy = 5;",
          "export const snippet = 6;",
          "export const metadata = 7;",
        ].join("\n"),
      });
      const vocabViolations = checkBoundaries(vocabRoot);
      for (const line of [1, 2, 4, 6, 7, 8]) {
        expect(has(vocabViolations, `${pkg}/src/vocab.ts`, line, "product-vocabulary")).toBe(true);
      }
      expect(
        vocabViolations.filter(
          (violation) =>
            violation.file === `${pkg}/src/clean.ts` && violation.rule === "product-vocabulary",
        ),
      ).toStrictEqual([]);

      const addressRoot = fixture({
        [`${otherPkg}/package.json`]: emptyPkg,
        [`${otherPkg}/src/index.ts`]: "export {};\n",
        [`${pkg}/package.json`]: emptyPkg,
        [`${pkg}/src/addr.ts`]: [
          'export const evm = "0x0123456789abcdef0123456789abcdef01234567";',
          'export const btcAddr = "bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kygt080";',
          "export const inv = `lnbc10u1p0abcdef`;",
          "// npub1qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqeqqqqqx",
          'export const shortHex = "0x1a2b9f0e";',
        ].join("\n"),
      });
      const addrViolations = checkBoundaries(addressRoot);
      for (const line of [1, 2, 3, 4]) {
        expect(has(addrViolations, `${pkg}/src/addr.ts`, line, "address-literal")).toBe(true);
      }
      expect(has(addrViolations, `${pkg}/src/addr.ts`, 5, "address-literal")).toBe(false);

      const jsxRoot = fixture({
        [`${otherPkg}/package.json`]: emptyPkg,
        [`${otherPkg}/src/index.ts`]: "export {};\n",
        [`${pkg}/package.json`]: emptyPkg,
        [`${pkg}/src/bad.tsx`]: [
          "export function Bad(props: { label?: string; n: number; a: string; b: string }) {",
          "  return (",
          "    <div>",
          "      <span>Submit</span>",
          '      <span>{"Save"}</span>',
          String.raw`      <span>{\`Step \${props.n}\`}</span>`
            .replaceAll("\\`", "`")
            .replaceAll(String.raw`\$`, "$"),
          '      <button type="button" aria-label="Close" />',
          '      <button type="button" aria-label={props.label ?? "Dismiss"} />',
          '      <button type="button" aria-label={props.label || "Cancel"} />',
          "      <span>{props.a}/{props.b}</span>",
          "      <span>+{props.n}</span>",
          '      <span>{props.a}{" · "}{props.b}</span>',
          String.raw`      <span>{\`\${props.a} / \${props.b}\`}</span>`
            .replaceAll("\\`", "`")
            .replaceAll(String.raw`\$`, "$"),
          "    </div>",
          "  );",
          "}",
        ].join("\n"),
        [`${pkg}/src/ok.test.tsx`]:
          'export function Demo() { return <button type="button" aria-label="Close">Submit</button>; }\n',
      });
      const jsxViolations = checkBoundaries(jsxRoot);
      for (const line of [4, 5, 6, 7, 8, 9]) {
        expect(has(jsxViolations, `${pkg}/src/bad.tsx`, line, "no-jsx-copy")).toBe(true);
      }
      for (const line of [10, 11, 12, 13]) {
        expect(has(jsxViolations, `${pkg}/src/bad.tsx`, line, "no-jsx-copy")).toBe(false);
      }
      expect(
        jsxViolations.filter((violation) => violation.file === `${pkg}/src/ok.test.tsx`),
      ).toStrictEqual([]);

      const parseRoot = fixture({
        [`${otherPkg}/package.json`]: emptyPkg,
        [`${otherPkg}/src/index.ts`]: "export {};\n",
        [`${pkg}/package.json`]: emptyPkg,
        [`${pkg}/src/broken.ts`]: "export const ok = 1;\nexport function ( {\n",
      });
      const parseViolations = checkBoundaries(parseRoot);
      expect(has(parseViolations, `${pkg}/src/broken.ts`, 2, "parse-error")).toBe(true);
    }

    const cliFailRoot = fixture({
      "packages/ui/package.json": emptyPkg,
      "packages/ui/src/index.ts": 'import x from "@qntx/wallet";\nexport const y = x;\n',
      "packages/ui-emoji/package.json": emptyPkg,
      "packages/ui-emoji/src/index.ts": "export {};\n",
    });
    const cliFail = spawnSync("bun", ["tools/check-boundaries.ts", cliFailRoot], {
      cwd: join(import.meta.dirname, ".."),
      encoding: "utf8",
    });
    expect(cliFail.status).toBe(1);
    expect(cliFail.stderr).toContain("packages/ui/src/index.ts:1");
    expect(cliFail.stderr).toContain("forbidden-import");

    const cliPassRoot = fixture({
      "packages/ui/package.json": emptyPkg,
      "packages/ui/src/index.ts": "export const value = 1;\n",
      "packages/ui-emoji/package.json": emptyPkg,
      "packages/ui-emoji/src/index.ts": "export const count = 2;\n",
    });
    const cliPass = spawnSync("bun", ["tools/check-boundaries.ts", cliPassRoot], {
      cwd: join(import.meta.dirname, ".."),
      encoding: "utf8",
    });
    expect(cliPass.status).toBe(0);
  });
});
