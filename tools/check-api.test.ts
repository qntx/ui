import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vite-plus/test";

import { entriesFromExports, slugOf } from "./check-api.ts";

function names(report: string): Set<string> {
  return new Set(report.match(/^export (?:\{ \w+ as |\w+ )\w+/gm));
}

it("both host reports expose scroll and gesture inputs", () => {
  const root = join(import.meta.dirname, "..");
  const git = (...args: string[]): string =>
    execFileSync("git", args, { cwd: root, encoding: "utf8" });
  const base = git("merge-base", "HEAD", "origin/main").trim();
  const reports = ["web", "native"].map((host) => {
    const file = `packages/ui/api/index.${host}.api.md`;
    const report = readFileSync(join(root, file), "utf8");
    const current = names(report);
    const previous = names(git("show", `${base}:${file}`));
    expect([...previous].filter((name) => !current.has(name))).toStrictEqual([]);
    for (const provider of ["ScrollInset", "GestureBoundary"]) {
      expect(report).toContain(`export function ${provider}(`);
    }
    for (const context of ["ScrollDefaultsContext", "ScrollRegistrationContext"]) {
      expect(report).toContain(`export const ${context}: Context<`);
    }
    expect(report).not.toMatch(/from ['"]react-native/);
    const inputs = report
      .split("\n\n")
      .filter((entry) =>
        /^(?:export )?(?:function|const|type) (?:GestureBoundary(?:Props)?|ScrollDefaults(?:Context)?|ScrollInset|ScrollRegistrationContext|PanGesture|NativeGesture)\b/m.test(
          entry,
        ),
      );
    return { current, inputs };
  });
  expect(reports[0]).toStrictEqual(reports[1]);
});

describe("entriesFromExports", () => {
  it("separates nested browser and react-native type branches", () => {
    const entries = entriesFromExports(
      {
        ".": {
          browser: { types: "./dist/web/index.d.mts", default: "./dist/web/index.mjs" },
          "react-native": { types: "./dist/native/index.d.ts", default: "./dist/native/index.js" },
          default: { types: "./dist/web/index.d.mts", default: "./dist/web/index.mjs" },
        },
      },
      process.cwd(),
    );
    expect(entries.map((entry) => entry.slug).toSorted()).toStrictEqual([
      "index.native",
      "index.web",
    ]);
  });

  it("slugs wildcard testing entries", () => {
    expect(slugOf("./testing/*")).toBe("testing-wildcard");
  });
});
