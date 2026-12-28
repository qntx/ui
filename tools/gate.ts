/**
 * `bun run check` — the gate. Runs every step in order from an empty cache, writes each step's
 * stdout and stderr to `.logs/<step>.log` in write order, and prints a summary per step. Failed
 * steps also print the last 200 log lines with checkout paths made relative. The gate runs all
 * steps and exits 1 if any fail. `--from <step>` resumes at a step; `--only <step>` runs one.
 */
import {
  closeSync,
  fstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  rmSync,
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

function writeStep(step: Step, path: string, reader: number): number {
  const fd = openSync(path, "r+");
  try {
    if (fstatSync(reader).nlink === 0) {
      throw new Error("Another gate replaced the log before the step started");
    }
    writeFileSync(fd, `$ ${step.command.join(" ")}\n`);
    // A shared offset keeps early stderr warnings from burying later stdout failures.
    const { exitCode } = Bun.spawnSync({
      cmd: [...step.command],
      cwd: ROOT,
      stdout: fd,
      stderr: fd,
    });
    writeFileSync(fd, `\nexit ${exitCode}\n`);
    return exitCode;
  } finally {
    closeSync(fd);
  }
}

/** Write the step log directly and return the command's exit code and console report. */
export function runStep(step: Step): { code: number; output: string } {
  mkdirSync(LOGS, { recursive: true });
  const started = Date.now();
  const log = join(".logs", `${step.name}.log`);
  const path = join(ROOT, log);
  // A fresh file resets permissions without truncating another gate's open descriptor.
  rmSync(path, { force: true });
  const reader = openSync(path, "wx+", 0o600);
  try {
    const code = writeStep(step, path, reader);
    const seconds = Math.round((Date.now() - started) / 1000);
    let output = `${code} ${step.name} (${seconds}s) ${step.command.join(" ")} -> ${log}`;
    const replaced = fstatSync(reader).nlink === 0;
    if (code !== 0 || replaced) {
      const contents = readFileSync(reader);
      if (replaced) {
        // The last finisher leaves its complete log, even when another run started later.
        rmSync(path, { force: true });
        writeFileSync(path, contents, { flag: "wx", mode: 0o600 });
      }
      if (code !== 0) {
        output += `\n${contents.toString().trimEnd().split("\n").slice(-200).join("\n")}`;
      }
    }
    return { code, output: relativePaths(output) };
  } finally {
    closeSync(reader);
  }
}

if (import.meta.main) {
  let failed = 0;
  for (const step of select(process.argv.slice(2))) {
    try {
      const { code, output } = runStep(step);
      console.log(output);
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
