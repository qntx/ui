/**
 * `bun tests/native-runtime/run.ts` — layer 6 runtime proof on the iOS simulator. Preflights the
 * host, builds and packs the tarballs and sets up fixture d exactly like the consumer runner in
 * `.cache/native-runtime/`, starts Metro, builds and installs the fixture development build with
 * `expo run:ios`, then deep-links each runtime state and screenshots it. Artefacts land in
 * `.logs/native-runtime/`. `--prepare-only` runs everything up to the first simulator step. Not
 * part of the gate: it needs a booted iPhone simulator. The script never installs a system tool.
 */

import { appendFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { spawn } from "bun";
import { PNG } from "pngjs";

import { RUNTIME_STATES } from "../consumer/expo/src/runtime-state.ts";
import {
  buildAndPack,
  execute,
  installFixture,
  requireSuccess,
  tail,
} from "../consumer/prepare.ts";
import { portFree, runMain } from "../visual/dev-env.ts";
import { findLogErrors } from "./log-scan.ts";
import { isErrorScreen } from "./redbox.ts";

const ROOT = join(import.meta.dirname, "..", "..");
const CACHE = join(ROOT, ".cache", "native-runtime");
const ARTEFACTS = join(ROOT, ".logs", "native-runtime");
const METRO_PORT = 8096;
const READY_TIMEOUT_MS = 120_000;

type Preflight = { readonly name: string; readonly ok: boolean; readonly detail: string };

const preflight = async (): Promise<{ checks: Preflight[]; udid: string | undefined }> => {
  const checks: Preflight[] = [];
  const xcodebuild = execute(["xcodebuild", "-checkFirstLaunchStatus"], ROOT);
  checks.push({
    name: "xcodebuild first launch",
    ok: xcodebuild.code === 0,
    detail:
      xcodebuild.code === 0
        ? "exit 0"
        : `xcodebuild first launch pending (exit ${xcodebuild.code})`,
  });
  const pod = execute(["pod", "--version"], ROOT);
  checks.push({
    name: "pod --version",
    ok: pod.code === 0,
    detail: pod.code === 0 ? pod.output.trim().split("\n")[0]! : `exit ${pod.code}`,
  });
  const devices = execute(["xcrun", "simctl", "list", "devices", "booted", "--json"], ROOT);
  let udid: string | undefined;
  if (devices.code === 0) {
    try {
      const parsed = JSON.parse(devices.output) as {
        devices: Record<string, Array<{ udid: string; name: string }>>;
      };
      const booted = Object.values(parsed.devices).flat();
      udid = booted.find((device) => device.name.includes("iPhone"))?.udid;
    } catch {
      udid = undefined;
    }
  }
  checks.push(
    {
      name: "booted iPhone simulator",
      ok: udid !== undefined,
      detail: udid ?? "none booted",
    },
    {
      name: `port ${METRO_PORT} free`,
      ok: await portFree(METRO_PORT),
      detail: (await portFree(METRO_PORT)) ? "free" : "in use",
    },
  );
  return { checks, udid };
};

const waitForReady = async (state: string): Promise<void> => {
  const marker = `QNTX_RUNTIME_READY ${state}`;
  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const log = readFileSync(join(ARTEFACTS, "metro.log"), "utf8");
    if (log.includes(marker)) {
      return;
    }
    await Bun.sleep(500);
  }
  throw new Error(`timed out waiting for ${marker} in metro.log`);
};

export async function main(): Promise<number> {
  const prepareOnly = process.argv.includes("--prepare-only");
  const { checks, udid } = await preflight();
  for (const check of checks) {
    console.log(`preflight ${check.name}: ${check.ok ? "ok" : "failed"} (${check.detail})`);
  }
  const failed = checks.filter((check) => !check.ok);
  if (failed.length > 0 && !prepareOnly) {
    console.error(`native runtime: not run: ${failed[0]!.detail}`);
    return 1;
  }

  console.log("prepare: building and packing both packages…");
  rmSync(CACHE, { recursive: true, force: true });
  mkdirSync(join(CACHE, "packs"), { recursive: true });
  mkdirSync(ARTEFACTS, { recursive: true });
  const packs = buildAndPack(join(CACHE, "packs"));
  const directory = installFixture("expo", packs, CACHE);
  requireSuccess(execute(["bun", "install"], directory), "bun install");
  console.log(`prepare: fixture ready at ${directory}`);
  if (prepareOnly) {
    console.log("native runtime: prepare-only complete");
    return 0;
  }

  const metroLog = join(ARTEFACTS, "metro.log");
  writeFileSync(metroLog, "");
  console.log(`starting Metro on port ${METRO_PORT}…`);
  const metro = spawn(["bunx", "expo", "start", "--port", String(METRO_PORT)], {
    cwd: directory,
    stdout: "pipe",
    stderr: "pipe",
    detached: true,
    env: { ...process.env, CI: "1" },
  });
  const tee = async (stream: ReadableStream<Uint8Array>): Promise<void> => {
    for await (const chunk of stream as unknown as AsyncIterable<Uint8Array>) {
      appendFileSync(metroLog, chunk);
    }
  };
  if (metro.stdout instanceof ReadableStream) {
    void tee(metro.stdout);
  }
  if (metro.stderr instanceof ReadableStream) {
    void tee(metro.stderr);
  }

  try {
    console.log("building and installing the fixture development build…");
    const build = execute(
      ["bunx", "expo", "run:ios", "--no-bundler", "--port", String(METRO_PORT), "--device", udid!],
      directory,
    );
    writeFileSync(join(ARTEFACTS, "build.log"), build.output);
    if (build.code !== 0) {
      throw new Error(`expo run:ios exited ${build.code}\n${tail(build.output)}`);
    }

    console.log(
      "not shot: press feedback and the open context menu need touch injection, which simctl does not provide",
    );
    const summary: Record<string, string> = {};
    for (const state of RUNTIME_STATES) {
      console.log(`state ${state}: opening deep link…`);
      requireSuccess(
        execute(["xcrun", "simctl", "openurl", udid!, `qntxfixture://runtime/${state}`], ROOT),
        `openurl ${state}`,
      );
      await waitForReady(state);
      const screenshot = join(ARTEFACTS, `${state}.png`);
      requireSuccess(
        execute(["xcrun", "simctl", "io", udid!, "screenshot", screenshot], ROOT),
        `screenshot ${state}`,
      );
      const png = PNG.sync.read(readFileSync(screenshot));
      if (isErrorScreen(png)) {
        throw new Error(`${state}.png shows an error screen (LogBox fatal red)`);
      }
      summary[state] = screenshot;
      console.log(`state ${state}: screenshot ok`);
    }

    for (const name of ["metro.log", "build.log"]) {
      const errors = findLogErrors(readFileSync(join(ARTEFACTS, name), "utf8"));
      if (errors.length > 0) {
        throw new Error(`${name} contains error markers:\n${errors.slice(0, 10).join("\n")}`);
      }
    }
    writeFileSync(join(ARTEFACTS, "summary.json"), `${JSON.stringify(summary, null, 2)}\n`);
    console.log("native runtime: ok");
    return 0;
  } finally {
    if (metro.exitCode === null) {
      try {
        process.kill(-metro.pid, "SIGTERM");
      } catch {
        metro.kill("SIGTERM");
      }
      await metro.exited.catch(() => 0);
    }
  }
}

if (import.meta.main) {
  await runMain(main);
}
