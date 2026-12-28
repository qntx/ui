import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import {
  copyFileSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, expect, it } from "vite-plus/test";

const roots: string[] = [];

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

function fixture(script: string) {
  const root = mkdtempSync(join(realpathSync(tmpdir()), "gate fixture-"));
  roots.push(root);
  mkdirSync(join(root, "tools"));
  copyFileSync(join(import.meta.dirname, "gate.ts"), join(root, "tools/gate.ts"));
  writeFileSync(join(root, "tools/clean.ts"), script);
  const logs = join(root, ".logs");
  const log = join(logs, "clean.log");
  const run = () =>
    spawnSync("bun", ["tools/gate.ts", "--only", "clean"], { cwd: root, encoding: "utf8" });
  return { root, logs, log, run };
}

function runGate(script: string) {
  const { root, log, run } = fixture(script);
  const result = run();
  return {
    root,
    code: result.status,
    lines: result.stdout.trimEnd().split("\n"),
    log: readFileSync(log, "utf8"),
  };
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

it("names the signal when a child exits without a code", () => {
  const { code, lines, log } = runGate('process.kill(process.pid, "SIGTERM");');
  expect(code).toBe(1);
  expect(lines[0]).toMatch(/^SIGTERM clean /);
  expect(log).toBe("$ bun tools/clean.ts\n\nexit SIGTERM\n");
  expect(lines.slice(1, -1).join("\n")).toBe(log.trimEnd());
});

it("runs every command when six gates start the same step together", async () => {
  const { root } = fixture(`
    import { appendFileSync } from "node:fs";
    appendFileSync("started", "x");
  `);
  writeFileSync(join(root, "ready.ts"), 'console.log("ready"); await Bun.stdin.text();');
  const gates = Array.from({ length: 6 }, () => {
    const args = ["--preload", "./ready.ts", "tools/gate.ts", "--only", "clean"];
    const child = spawn("bun", args, { cwd: root });
    const finished = once(child, "close");
    const ready = Promise.race([once(child.stdout, "data"), finished]);
    return { child, ready, finished };
  });
  try {
    await Promise.all(gates.map(async ({ ready }) => ready));
  } finally {
    for (const { child } of gates) {
      child.stdin.end();
    }
    await Promise.all(gates.map(async ({ finished }) => finished));
  }
  expect(readFileSync(join(root, "started"), "utf8")).toBe("xxxxxx");
  expect(gates.map(({ child }) => child.exitCode)).toStrictEqual([0, 0, 0, 0, 0, 0]);
});

it("reports and publishes its own failure when another gate finishes first", () => {
  const { log, lines } = runGate(`
    import { execFileSync } from "node:child_process";
    import { readFileSync } from "node:fs";
    if (process.env.INNER_GATE === "1") {
      for (let i = 1; i <= 300; i++) console.log("inner passed", i);
      process.exit(0);
    }
    console.error("outer failed");
    execFileSync("bun", ["tools/gate.ts", "--only", "clean"], {
      env: { ...process.env, INNER_GATE: "1" },
    });
    const inner = readFileSync(".logs/clean.log", "utf8");
    if (!inner.endsWith("inner passed 300\\n\\nexit 0\\n")) throw new Error("inner log incomplete");
    process.exit(7);
  `);
  expect(log).toBe("$ bun tools/clean.ts\nouter failed\n\nexit 7\n");
  expect(lines.slice(1, -1).join("\n")).toBe(log.trimEnd());
});

it("keeps the previous log visible until the next step finishes", () => {
  const { logs, log, run } = fixture(`
    import { readFileSync } from "node:fs";
    console.log("partial");
    console.log(readFileSync(".logs/clean.log", "utf8"));
  `);
  mkdirSync(logs);
  writeFileSync(log, "previous");
  expect(run().status).toBe(0);
  expect(readFileSync(log, "utf8")).toBe("$ bun tools/clean.ts\npartial\nprevious\n\nexit 0\n");
  expect(statSync(log).mode.toString(8)).toMatch(/600$/);
  expect(readdirSync(logs)).toStrictEqual(["clean.log"]);
});

it("keeps the completed log when the gate is killed mid-step", () => {
  const { root, logs, log } = fixture(`
    import { writeSync } from "node:fs";
    writeSync(1, Buffer.alloc(1024 * 1024, 120));
    process.kill(Number(process.argv[2]), "SIGKILL");
  `);
  mkdirSync(logs);
  writeFileSync(log, "completed");
  const script = `
    import { runStep } from "./tools/gate.ts";
    runStep({ name: "clean", command: ["bun", "tools/clean.ts", String(process.pid)] });
  `;
  const interrupted = spawnSync("bun", ["-e", script], { cwd: root });
  expect(interrupted.signal).toBe("SIGKILL");
  expect(statSync(log).size).toBe("completed".length);
  expect(readFileSync(log, "utf8")).toBe("completed");
  expect(readdirSync(logs)).toStrictEqual(["clean.log"]);
});

it("replaces a write-only log without reading it for the report", () => {
  const { logs, log, run } = fixture('console.error("new failure"); process.exit(7);');
  mkdirSync(logs);
  writeFileSync(log, "previous", { mode: 0o200 });
  const result = run();
  expect(result.status).toBe(1);
  expect(result.stderr).toBe("");
  expect(result.stdout).toContain("new failure\n\nexit 7\ngate: 1 step(s) failed");
  expect(statSync(log).mode.toString(8)).toMatch(/600$/);
  expect(readFileSync(log, "utf8")).toBe("$ bun tools/clean.ts\nnew failure\n\nexit 7\n");
});

it.each(["0400", "0644"])("refuses a hard-linked log with mode %s", (mode) => {
  const { root, logs, log, run } = fixture('console.log("done");');
  mkdirSync(logs);
  const saved = join(root, "saved");
  writeFileSync(saved, "previous", { mode });
  linkSync(saved, log);
  const before = statSync(saved);
  const result = run();
  expect(result.status).toBe(1);
  expect(result.stderr).toContain("hard links: .logs/clean.log");
  expect(result.stderr).not.toContain(root);
  expect(result.stdout).toContain("gate: 1 step(s) failed");
  expect(readFileSync(saved, "utf8")).toBe("previous");
  expect(statSync(saved).mode).toBe(before.mode);
  expect(statSync(log).ino).toBe(before.ino);
});

it("refuses a symlinked log directory without changing its target", () => {
  const { root, logs, run } = fixture('console.log("done");');
  const saved = join(root, "clean.log");
  writeFileSync(saved, "previous");
  const { mode } = statSync(saved);
  symlinkSync(root, logs);
  const result = run();
  expect(result.status).toBe(1);
  expect(result.stderr).toContain(".logs");
  expect(readFileSync(saved, "utf8")).toBe("previous");
  expect(statSync(saved).mode).toBe(mode);
});

it("does not grant write permission to a read-only log", () => {
  const { logs, log, run } = fixture('console.log("done");');
  mkdirSync(logs);
  writeFileSync(log, "previous", { mode: 0o400 });
  const { mode } = statSync(log);
  const result = run();
  expect(result.status).toBe(1);
  expect(result.stderr).toContain(".logs/clean.log");
  expect(readFileSync(log, "utf8")).toBe("previous");
  expect(statSync(log).mode).toBe(mode);
});

it("prints the failed step even when its log cannot be written", () => {
  const { root, log, run } = fixture(`
    console.error(process.cwd() + "/case.ts:7 failed");
    process.exit(7);
  `);
  mkdirSync(log, { recursive: true });
  const result = run();
  expect(result.status).toBe(1);
  expect(result.stdout.trimEnd().split("\n")).toStrictEqual([
    expect.stringMatching(/^7 clean \(\d+s\) bun tools\/clean.ts$/),
    "$ bun tools/clean.ts",
    "./case.ts:7 failed",
    "",
    "exit 7",
    "gate: 1 step(s) failed",
  ]);
  expect(result.stderr).toContain(".logs/clean.log");
  expect(result.stderr).not.toContain(root);
});

it("reports a refused log destination without exposing the checkout", () => {
  const { root, logs, log, run } = fixture('console.log("done");');
  mkdirSync(log, { recursive: true });
  const { mode } = statSync(log);
  const result = run();
  expect(result.status).toBe(1);
  expect(statSync(log).mode).toBe(mode);
  expect(readdirSync(logs)).toStrictEqual(["clean.log"]);
  expect(result.stderr).not.toContain(root);
  expect(result.stderr).toContain("clean.log");
  expect(result.stdout).toContain("gate: 1 step(s) failed");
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
