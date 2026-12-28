/**
 * `bun run check` — the gate. Runs every step in order from an empty cache, writes each step's
 * output to `.logs/<step>.log`, and prints a summary per step. Failed steps also print the last 200
 * log lines with checkout paths made relative. The gate runs all selected steps and exits 1 if any
 * fail. `--from <step>` resumes at a step; `--only <step>` runs one.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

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

/** Save the complete step log and return the command's exit code and console report. */
export function runStep(step: Step): { code: number; output: string } {
  mkdirSync(LOGS, { recursive: true });
  const started = Date.now();
  const run = Bun.spawnSync({
    cmd: [...step.command],
    cwd: ROOT,
    stdout: "pipe",
    stderr: "pipe",
  });
  const code = run.exitCode;
  const command = step.command.join(" ");
  const log = join(".logs", `${step.name}.log`);
  const text = `$ ${command}\n${run.stdout.toString()}${run.stderr.toString()}\nexit ${code}`;
  writeFileSync(join(ROOT, log), `${text}\n`);
  const seconds = Math.round((Date.now() - started) / 1000);
  const summary = `${code} ${step.name} (${seconds}s) ${command} -> ${log}`;
  const output = code === 0 ? summary : `${summary}\n${text.split("\n").slice(-200).join("\n")}`;
  return { code, output: output.replaceAll(pathToFileURL(ROOT).href, ".").replaceAll(ROOT, ".") };
}

if (import.meta.main) {
  let failed = 0;
  for (const step of select(process.argv.slice(2))) {
    const { code, output } = runStep(step);
    console.log(output);
    if (code !== 0) {
      failed += 1;
    }
  }
  console.log(failed === 0 ? "gate: ok" : `gate: ${failed} step(s) failed`);
  process.exitCode = failed === 0 ? 0 : 1;
}
