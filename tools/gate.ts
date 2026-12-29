/**
 * `bun run check` — the gate. Runs every step in order from an empty cache, writes each step's
 * stdout and stderr to `.logs/<step>.log` in write order, and prints a summary per step. Failed
 * steps also print the last 200 log lines with checkout paths made relative. The gate runs all
 * steps and exits 1 if any fail. `--from <step>` resumes at a step; `--only <step>` runs one.
 */
import {
  accessSync,
  constants,
  lstatSync,
  mkdirSync,
  mkdtempDisposableSync,
  renameSync,
  writeFileSync,
} from "node:fs";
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

function relativePaths(text: string): string {
  return text.replaceAll(pathToFileURL(ROOT).href, ".").replaceAll(ROOT, ".");
}

function writeLog(log: string, contents: string): void {
  mkdirSync(LOGS, { recursive: true });
  if (!lstatSync(LOGS).isDirectory()) {
    throw new Error("Expected a directory, not a link: .logs");
  }
  const path = join(ROOT, log);
  const existing = lstatSync(path, { throwIfNoEntry: false });
  if (existing) {
    if (!existing.isFile()) {
      throw new Error(`Not a regular file: ${log}`);
    }
    if (existing.nlink > 1) {
      throw new Error(`Refusing to overwrite a log with multiple hard links: ${log}`);
    }
    // Rename only requires directory permission. Respect the existing file's permissions too.
    accessSync(path, constants.W_OK);
  }
  // Readers and concurrent gates must see a complete log from one invocation.
  using staging = mkdtempDisposableSync(join(LOGS, ".step-"));
  const file = join(staging.path, "output");
  writeFileSync(file, contents, { mode: 0o600 });
  renameSync(file, path);
}

type StepResult = {
  readonly code: number | NodeJS.Signals;
  readonly output: string;
  readonly log: string;
  readonly contents: string;
};

/** Return the command result and console report independently of whether the log can be saved. */
export function runStep(step: Step): StepResult {
  const started = Date.now();
  // Merge before capture so early stderr warnings cannot bury later stdout failures.
  const { exitCode, signalCode, stdout } = Bun.spawnSync({
    cmd: ["sh", "-c", 'exec "$@" 2>&1', "sh", ...step.command],
    cwd: ROOT,
    stdout: "pipe",
  });
  const code = signalCode ?? exitCode ?? 1;
  const command = step.command.join(" ");
  const contents = `$ ${command}\n${stdout.toString()}\nexit ${code}\n`;
  const log = join(".logs", `${step.name}.log`);

  const seconds = Math.round((Date.now() - started) / 1000);
  let output = `${code} ${step.name} (${seconds}s) ${command} -> ${log}`;
  if (code !== 0) {
    output += `\n${contents.trimEnd().split("\n").slice(-200).join("\n")}`;
  }
  return { code, output: relativePaths(output), log, contents };
}

if (import.meta.main) {
  let failed = 0;
  for (const step of select(process.argv.slice(2))) {
    try {
      const { code, output, log, contents } = runStep(step);
      try {
        writeLog(log, contents);
      } finally {
        console.log(output);
      }
      if (code === 0) {
        continue;
      }
    } catch (error) {
      console.error(`${step.name}: ${relativePaths(String(error))}`);
    }
    failed += 1;
  }
  console.log(failed === 0 ? "gate: ok" : `gate: ${failed} step(s) failed`);
  process.exitCode = failed === 0 ? 0 : 1;
}
