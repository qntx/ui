/**
 * `bun tests/native-runtime/run.ts` — layer 6 runtime proof on the iOS simulator. Preflights the
 * host, builds and packs the tarballs and sets up fixture d exactly like the consumer runner in
 * `.cache/native-runtime/`, prebuilds and builds the iOS app with project-local DerivedData, then
 * lets one persistent `expo run:ios --binary` process own Metro, installation and launch. The app
 * drives its own runtime states and logs a ready marker for each screenshot. Artefacts land in
 * `.logs/native-runtime/`. `--prepare-only` stops after fixture installation. Not part of the gate:
 * it needs Xcode, CocoaPods and enough disk for an iOS build. The script never installs a system
 * tool.
 */

import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

import { spawn } from "bun";
import { PNG } from "pngjs";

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
import { chooseSimulatorPlan } from "./simulator.ts";
import type { SimctlList } from "./simulator.ts";
import { RUNTIME_STATES } from "./states.ts";

const ROOT = join(import.meta.dirname, "..", "..");
const CACHE = join(ROOT, ".cache", "native-runtime");
const ARTEFACTS = join(ROOT, ".logs", "native-runtime");
const METRO_PORT = 8096;
const FIRST_READY_TIMEOUT_MS = 45 * 60_000;
const READY_TIMEOUT_MS = 120_000;

type Preflight = { readonly name: string; readonly ok: boolean; readonly detail: string };

export const iosPreflight = (): Preflight[] => {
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
  return checks;
};

const preflight = async (): Promise<Preflight[]> => {
  const checks = iosPreflight();
  const metroFree = await portFree(METRO_PORT);
  checks.push({
    name: `port ${METRO_PORT} free`,
    ok: metroFree,
    detail: metroFree ? "free" : "in use",
  });
  return checks;
};

const teeStream = async (stream: ReadableStream<Uint8Array>, logPath: string): Promise<void> => {
  for await (const chunk of stream as unknown as AsyncIterable<Uint8Array>) {
    appendFileSync(logPath, chunk);
  }
};

type PersistentChild = ReturnType<typeof spawn>;

const pipeChildLog = (child: PersistentChild, logPath: string): Array<Promise<void>> => {
  const pipes: Array<Promise<void>> = [];
  if (child.stdout instanceof ReadableStream) {
    pipes.push(teeStream(child.stdout, logPath));
  }
  if (child.stderr instanceof ReadableStream) {
    pipes.push(teeStream(child.stderr, logPath));
  }
  return pipes;
};

const runLogged = async (
  cmd: ReadonlyArray<string>,
  cwd: string,
  logPath: string,
  env: Record<string, string | undefined> = {},
): Promise<number> => {
  appendFileSync(logPath, `\n$ ${cmd.join(" ")}\n`);
  const child = spawn([...cmd], {
    cwd,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, ...env },
  });
  const pipes = pipeChildLog(child, logPath);
  const code = await child.exited;
  await Promise.all(pipes);
  return code;
};

const waitForReady = async (
  state: string,
  expo: PersistentChild,
  timeoutMs: number,
): Promise<void> => {
  const marker = `QNTX_RUNTIME_READY ${state}`;
  const expoLog = join(ARTEFACTS, "expo.log");
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const log = readFileSync(expoLog, "utf8");
    if (log.includes(marker)) {
      return;
    }
    const errors = findLogErrors(log);
    if (errors.length > 0) {
      throw new Error(
        `expo.log contains error markers before ${marker}:\n${errors.slice(0, 10).join("\n")}`,
      );
    }
    if (expo.exitCode !== null) {
      throw new Error(
        `expo run:ios exited ${expo.exitCode} before ${marker}\n${tail(readFileSync(expoLog, "utf8"))}`,
      );
    }
    await Bun.sleep(500);
  }
  throw new Error(
    `timed out waiting for ${marker} in expo.log\n${tail(readFileSync(expoLog, "utf8"))}`,
  );
};

const selectAndBootSimulator = (): { udid: string; name: string } => {
  const listed = execute(["xcrun", "simctl", "list", "--json"], ROOT);
  requireSuccess(listed, "xcrun simctl list --json");
  const plan = chooseSimulatorPlan(
    JSON.parse(listed.output) as SimctlList,
    process.env["QNTX_UI_SIMULATOR_UDID"],
  );
  const { name } = plan;
  let udid = plan.action === "use" ? plan.udid : "";
  if (plan.action === "create") {
    console.log(`creating simulator ${plan.name} (${plan.deviceTypeName}, ${plan.runtimeName})…`);
    const created = execute(
      ["xcrun", "simctl", "create", plan.name, plan.deviceType, plan.runtime],
      ROOT,
    );
    requireSuccess(created, "xcrun simctl create");
    udid = created.output.trim();
  }
  const boot = execute(["xcrun", "simctl", "boot", udid], ROOT);
  if (boot.code !== 0 && !boot.output.includes("current state: Booted")) {
    throw new Error(`xcrun simctl boot exited ${boot.code}\n${tail(boot.output)}`);
  }
  requireSuccess(execute(["xcrun", "simctl", "bootstatus", udid, "-b"], ROOT), "simctl bootstatus");
  return { udid, name };
};

export const iosProject = (directory: string): { workspace: string; scheme: string } => {
  const ios = join(directory, "ios");
  const workspaceName = readdirSync(ios).find((entry) => entry.endsWith(".xcworkspace"));
  if (workspaceName === undefined) {
    throw new Error(`no xcworkspace found in ${ios}`);
  }
  return {
    workspace: join("ios", workspaceName),
    scheme: workspaceName.slice(0, -".xcworkspace".length),
  };
};

const builtAppPath = (derivedData: string, scheme: string): string => {
  const products = join(derivedData, "Build", "Products", "Debug-iphonesimulator");
  const apps = readdirSync(products).filter((entry) => entry.endsWith(".app"));
  const app = apps.find((entry) => entry === `${scheme}.app`) ?? apps[0];
  if (app === undefined) {
    throw new Error(`no built .app found in ${products}`);
  }
  return join(products, app);
};

export async function main(): Promise<number> {
  const prepareOnly = process.argv.includes("--prepare-only");
  const checks = await preflight();
  for (const check of checks) {
    console.log(`preflight ${check.name}: ${check.ok ? "ok" : "failed"} (${check.detail})`);
  }
  const failed = checks.find((check) => !check.ok);
  if (failed !== undefined && !prepareOnly) {
    console.error(`native runtime: not run: ${failed.detail}`);
    return 1;
  }

  console.log("prepare: building and packing both packages…");
  rmSync(CACHE, { recursive: true, force: true });
  mkdirSync(join(CACHE, "packs"), { recursive: true });
  mkdirSync(ARTEFACTS, { recursive: true });
  const packs = buildAndPack(join(CACHE, "packs"));
  const directory = installFixture("expo", packs, CACHE);
  requireSuccess(execute(["git", "init", "-q"], directory), "git init fixture");
  requireSuccess(execute(["bun", "install"], directory), "bun install");
  requireSuccess(execute(["bun", "run", "gen:theme"], directory), "consumer theme generation");
  console.log(`prepare: fixture ready at ${directory}`);
  if (prepareOnly) {
    console.log("native runtime: prepare-only complete");
    return 0;
  }

  const buildLog = join(ARTEFACTS, "build.log");
  const expoLog = join(ARTEFACTS, "expo.log");
  writeFileSync(buildLog, "");
  writeFileSync(expoLog, "");
  let udid: string | undefined;
  let expo: PersistentChild | undefined;
  let derivedData: string | undefined;
  try {
    if (
      (await runLogged(["bunx", "expo", "prebuild", "--platform", "ios"], directory, buildLog, {
        CI: "1",
      })) !== 0
    ) {
      throw new Error(`expo prebuild failed\n${tail(readFileSync(buildLog, "utf8"))}`);
    }

    const simulator = selectAndBootSimulator();
    ({ udid } = simulator);
    console.log(`simulator: ${simulator.name} (${udid})`);
    const project = iosProject(directory);
    derivedData = join(directory, "ios", "build");
    const buildCode = await runLogged(
      [
        "xcodebuild",
        "-workspace",
        project.workspace,
        "-configuration",
        "Debug",
        "-scheme",
        project.scheme,
        "-destination",
        `id=${udid}`,
        "-derivedDataPath",
        derivedData,
        "COCOAPODS_PARALLEL_CODE_SIGN=true",
        "COMPILER_INDEX_STORE_ENABLE=NO",
      ],
      directory,
      buildLog,
      {
        RCT_METRO_PORT: String(METRO_PORT),
        RCT_NO_LAUNCH_PACKAGER: "true",
      },
    );
    if (buildCode !== 0) {
      throw new Error(`xcodebuild exited ${buildCode}\n${tail(readFileSync(buildLog, "utf8"))}`);
    }
    const binary = builtAppPath(derivedData, project.scheme);
    console.log(`built app: ${binary}`);

    console.log(`starting Expo and Metro on port ${METRO_PORT}…`);
    expo = spawn(
      [
        "bunx",
        "expo",
        "run:ios",
        "--binary",
        binary,
        "--port",
        String(METRO_PORT),
        "--device",
        udid,
      ],
      {
        cwd: directory,
        stdout: "pipe",
        stderr: "pipe",
        detached: true,
        env: { ...process.env, CI: "1" },
      },
    );
    void Promise.all(pipeChildLog(expo, expoLog));

    console.log(
      "not shot: press feedback and the open context menu need touch injection, which simctl does not provide",
    );
    const states: Array<Record<string, unknown>> = [];
    const started = Date.now();
    for (const [index, state] of RUNTIME_STATES.entries()) {
      const stateStarted = Date.now();
      await waitForReady(state, expo, index === 0 ? FIRST_READY_TIMEOUT_MS : READY_TIMEOUT_MS);
      const readyMs = Date.now() - stateStarted;
      const screenshot = join(ARTEFACTS, `${state}.png`);
      requireSuccess(
        execute(["xcrun", "simctl", "io", udid, "screenshot", screenshot], ROOT),
        `screenshot ${state}`,
      );
      const png = PNG.sync.read(readFileSync(screenshot));
      if (isErrorScreen(png)) {
        throw new Error(`${state}.png shows an error screen (LogBox fatal red)`);
      }
      states.push({
        state,
        screenshot,
        readyMs,
        screenshotMs: Date.now() - stateStarted,
      });
      console.log(`state ${state}: screenshot ok`);
    }

    for (const name of ["expo.log", "build.log"]) {
      const errors = findLogErrors(readFileSync(join(ARTEFACTS, name), "utf8"));
      if (errors.length > 0) {
        throw new Error(`${name} contains error markers:\n${errors.slice(0, 10).join("\n")}`);
      }
    }
    writeFileSync(
      join(ARTEFACTS, "summary.json"),
      `${JSON.stringify(
        {
          udid,
          simulatorName: simulator.name,
          states,
          timings: { totalMs: Date.now() - started },
        },
        null,
        2,
      )}\n`,
    );
    console.log("native runtime: ok");
    return 0;
  } finally {
    if (expo !== undefined && expo.exitCode === null) {
      try {
        process.kill(-expo.pid, "SIGTERM");
      } catch {
        expo.kill("SIGTERM");
      }
      await expo.exited.catch(() => 0);
    }
    if (udid !== undefined) {
      execute(["xcrun", "simctl", "shutdown", udid], ROOT);
    }
    if (derivedData !== undefined && existsSync(derivedData)) {
      rmSync(derivedData, { recursive: true, force: true });
    }
  }
}

if (import.meta.main) {
  await runMain(main);
}
