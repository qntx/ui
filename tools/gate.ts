/**
 * `bun run check` — the gate. Runs every step in order from an empty cache, writes each step's
 * output to `.logs/<step>.log`, prints `<exit code> <step> <command>` per step, and fails at the
 * end when any step failed. A failing step does not stop the later ones, so one run reports every
 * failure. `--from <step>` resumes at a step; `--only <step>` runs one.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export type Step = { readonly name: string; readonly command: ReadonlyArray<string> };

export const STEPS: ReadonlyArray<Step> = [
  { name: "clean", command: ["bun", "tools/clean.ts"] },
  { name: "cache-clean", command: ["bunx", "vp", "cache", "clean"] },
  { name: "commits", command: ["bun", "run", "check:commits"] },
  { name: "secrets", command: ["bun", "run", "check:secrets"] },
  { name: "notices", command: ["bun", "tools/check-notices.ts"] },
  { name: "lint", command: ["bun", "run", "lint"] },
  { name: "typecheck", command: ["bun", "run", "typecheck"] },
  { name: "test", command: ["bun", "run", "test"] },
  { name: "build", command: ["bun", "run", "build"] },
  { name: "native-gallery", command: ["bun", "tests/native-runtime/gallery/run.ts"] },
  { name: "check-pkg", command: ["bun", "run", "check:pkg"] },
  { name: "visual", command: ["bun", "run", "test:visual"] },
  { name: "consumer", command: ["bun", "run", "test:consumer"] },
];

const ROOT = join(import.meta.dirname, "..");
const LOGS = join(ROOT, ".logs");

function select(argv: ReadonlyArray<string>): ReadonlyArray<Step> {
  const [flag, name] = argv;
  if (flag === undefined) {
    return STEPS;
  }
  const index = STEPS.findIndex((step) => step.name === name);
  if ((flag !== "--from" && flag !== "--only") || index === -1) {
    throw new Error(
      `usage: bun tools/gate.ts [--from|--only <${STEPS.map((s) => s.name).join("|")}>]`,
    );
  }
  return flag === "--only" ? STEPS.slice(index, index + 1) : STEPS.slice(index);
}

if (import.meta.main) {
  mkdirSync(LOGS, { recursive: true });
  const results: Array<{ step: Step; code: number }> = [];
  for (const step of select(process.argv.slice(2))) {
    const started = Date.now();
    const run = Bun.spawnSync({
      cmd: [...step.command],
      cwd: ROOT,
      stdout: "pipe",
      stderr: "pipe",
    });
    const code = run.exitCode;
    const log = join(".logs", `${step.name}.log`);
    writeFileSync(
      join(ROOT, log),
      `$ ${step.command.join(" ")}\n${run.stdout.toString()}${run.stderr.toString()}\nexit ${code}\n`,
    );
    results.push({ step, code });
    const seconds = Math.round((Date.now() - started) / 1000);
    console.log(`${code} ${step.name} (${seconds}s) ${step.command.join(" ")} -> ${log}`);
  }
  const failed = results.filter((r) => r.code !== 0);
  console.log(failed.length === 0 ? "gate: ok" : `gate: ${failed.length} step(s) failed`);
  process.exitCode = failed.length === 0 ? 0 : 1;
}
