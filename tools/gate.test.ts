import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { expect, it } from "vite-plus/test";

function runGate(script: string) {
  const root = mkdtempSync(join(realpathSync(tmpdir()), "gate fixture-"));
  try {
    mkdirSync(join(root, "tools"));
    copyFileSync(join(import.meta.dirname, "gate.ts"), join(root, "tools/gate.ts"));
    writeFileSync(join(root, "tools/clean.ts"), script);
    const result = spawnSync("bun", ["tools/gate.ts", "--only", "clean"], {
      cwd: root,
      encoding: "utf8",
    });
    return {
      root,
      code: result.status,
      lines: result.stdout.trimEnd().split("\n"),
      log: readFileSync(join(root, ".logs/clean.log"), "utf8"),
    };
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

it("prints the log of a failed step", () => {
  const { code, lines, log } = runGate(
    'console.log("case 1"); console.error("failed"); process.exit(7);',
  );
  expect(code).toBe(1);
  expect(log).toBe("$ bun tools/clean.ts\ncase 1\nfailed\n\nexit 7\n");
  expect(lines).toStrictEqual([
    expect.stringMatching(/^7 clean \(\d+s\) bun tools\/clean.ts -> \.logs\/clean.log$/),
    ...log.trimEnd().split("\n"),
    "gate: 1 step(s) failed",
  ]);
});

it("keeps a late stdout failure after earlier stderr warnings", () => {
  const { lines, log } = runGate(`
    console.log("building");
    for (let i = 1; i <= 5000; i++) console.error("warning", i);
    console.log("failed: toast scan");
    console.error("preview stopped");
    process.exit(1);
  `);
  expect(lines.slice(-6)).toStrictEqual([
    "warning 5000",
    "failed: toast scan",
    "preview stopped",
    "",
    "exit 1",
    "gate: 1 step(s) failed",
  ]);
  expect(log).toContain("building\nwarning 1\n");
  expect(log.endsWith(`${lines.slice(1, -1).join("\n")}\n`)).toBe(true);
});

it("keeps checkout paths in the local log but out of the failed step report", () => {
  const { root, lines, log } = runGate(`
    const cwd = process.cwd();
    console.log("RUN", cwd);
    console.error(cwd + "/tools/clean.ts:7 failed in " + cwd);
    console.error("at", import.meta.url);
    process.exit(1);
  `);
  expect(log).toContain(`${root}/tools/clean.ts:7 failed in ${root}`);
  expect(lines.join("\n")).not.toContain(root);
  expect(lines).toContain("RUN .");
  expect(lines).toContain("./tools/clean.ts:7 failed in .");
  expect(lines).toContain("at ./tools/clean.ts");
});

it.each([196, 197, 198, 1000])("keeps the last 200 log lines for %i cases", (count) => {
  const { lines, log } = runGate(
    `for (let i = 1; i <= ${count}; i++) console.log(i); process.exit(1);`,
  );
  const tail = lines.slice(1, -1);
  expect(log).toContain("\n1\n");
  expect(tail).toHaveLength(Math.min(count + 3, 200));
  expect(log.endsWith(`${tail.join("\n")}\n`)).toBe(true);
});

it("prints only the summary for a passing step", () => {
  const { code, lines, log } = runGate('console.log("passed");');
  expect(code).toBe(0);
  expect(log).toContain("\npassed\n");
  expect(lines).toStrictEqual([
    expect.stringMatching(/^0 clean \(\d+s\) bun tools\/clean.ts -> \.logs\/clean.log$/),
    "gate: ok",
  ]);
});
