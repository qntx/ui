/**
 * `bun tests/visual/run.ts` — pixel-exact gallery baselines. Builds apps/gallery for production,
 * serves `dist` with `vite preview` on the gallery port, starts `playwright run-server` inside the
 * pinned Playwright image as `linux/amd64`, then runs the host-side spec connected through
 * `connectOptions.wsEndpoint` with `exposeNetwork: "<loopback>"` so the containerized browser
 * reaches the host preview. Docker is a prerequisite: the script checks `docker info` and never
 * starts, stops, installs, or reconfigures the engine itself. The run-server container and preview
 * server are removed on success and failure.
 */

import { spawnSync } from "node:child_process";
import { join } from "node:path";

import { spawn } from "bun";

import { COMPARISON_PORT, GALLERY_PORT, VISUAL_RUN_SERVER_PORT } from "../../tools/ports.ts";
import { busyPort, run, runMain, spawnTracked, stopChildren, waitForPort } from "./dev-env.ts";

const ROOT = join(import.meta.dirname, "..", "..");
const GALLERY = join(ROOT, "apps", "gallery");
const WEB_PORT = GALLERY_PORT;
const WS_PORT = VISUAL_RUN_SERVER_PORT;
const PLAYWRIGHT_VERSION = "1.65.1";
const IMAGE = `mcr.microsoft.com/playwright:v${PLAYWRIGHT_VERSION}-noble`;

const dockerRunning = (): boolean => {
  const result = spawnSync("docker", ["info"], { encoding: "utf8" });
  return result.status === 0;
};

const waitForRunServer = async (containerId: string, timeoutMs = 300_000): Promise<void> => {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const logs = spawnSync("docker", ["logs", containerId], { encoding: "utf8" });
    if (`${logs.stdout}${logs.stderr}`.includes("Listening on")) {
      return;
    }
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 500);
    });
  }
  throw new Error(`playwright run-server in ${IMAGE} did not report "Listening on" in time`);
};

export async function main(): Promise<number> {
  if (!dockerRunning()) {
    console.error(
      "Docker engine is not running — the visual suite needs `docker info` to succeed; " +
        "start your Docker engine outside this repository and rerun `bun run test:visual`",
    );
    return 1;
  }
  const busy = await busyPort([WEB_PORT, WS_PORT, COMPARISON_PORT]);
  if (busy !== undefined) {
    console.error(`port ${busy} is already in use — stop the process using it first`);
    return 1;
  }

  console.log("building apps/gallery (production)…");
  const buildCode = await run(["bunx", "vp", "run", "@qntx/gallery#build"], undefined, ROOT);
  if (buildCode !== 0) {
    return buildCode;
  }

  console.log(`serving apps/gallery/dist with vite preview on :${WEB_PORT}…`);
  spawnTracked(["bun", "run", "preview"], undefined, { cwd: GALLERY, detached: true });
  await waitForPort(WEB_PORT, "gallery preview");

  const docker = spawn(
    [
      "docker",
      "run",
      "--rm",
      "--init",
      "--platform",
      "linux/amd64",
      "-d",
      "-p",
      `${WS_PORT}:${WS_PORT}`,
      IMAGE,
      "npx",
      "-y",
      `playwright@${PLAYWRIGHT_VERSION}`,
      "run-server",
      "--port",
      String(WS_PORT),
      "--host",
      "0.0.0.0",
    ],
    { stdout: "pipe", stderr: "inherit" },
  );
  const dockerIdOutput = await new Response(docker.stdout).text();
  const containerId = dockerIdOutput.trim().slice(0, 12);
  if (containerId === "") {
    throw new Error(`docker did not start ${IMAGE}`);
  }

  const stopContainer = async (): Promise<void> => {
    spawnSync("docker", ["stop", containerId], { stdio: "ignore" });
    await docker.exited.catch(() => 0);
  };

  try {
    // A cold image pull can take minutes, so the container gets a longer budget.
    await waitForRunServer(containerId);
    spawnTracked(
      ["bunx", "vp", "dev", "--host", "127.0.0.1", "--port", String(COMPARISON_PORT)],
      undefined,
      { cwd: join(ROOT, "tests/visual/comparison"), detached: true },
    );
    await waitForPort(COMPARISON_PORT, "comparison fixture");
    return await run(
      [
        "bunx",
        "playwright",
        "test",
        "-c",
        "tests/visual/comparison/playwright.config.ts",
        ...process.argv.slice(2),
      ],
      { PW_TEST_CONNECT_WS_ENDPOINT: `ws://127.0.0.1:${WS_PORT}/` },
      ROOT,
    );
  } finally {
    await stopContainer();
    await stopChildren();
  }
}

if (import.meta.main) {
  await runMain(main);
}
