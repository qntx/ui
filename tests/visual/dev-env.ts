/**
 * Process and port helpers for the visual runner: port probing, a kill-tracked child registry,
 * sequential command execution, and shared teardown. The runner owns every process it starts and
 * tears the whole tree down on success, failure, or SIGINT.
 */

import { createConnection } from "node:net";

import { spawn } from "bun";
import type { Subprocess } from "bun";

export const portFree = async (port: number): Promise<boolean> =>
  new Promise((resolve) => {
    const socket = createConnection({ port, host: "127.0.0.1" });
    socket.once("connect", () => {
      socket.destroy();
      resolve(false);
    });
    socket.once("error", () => {
      resolve(true);
    });
  });

/** Returns the first port that is already in use, or `undefined` when all are free. */
export const busyPort = async (ports: number[]): Promise<number | undefined> => {
  const occupied = await Promise.all(
    ports.map(async (port) => ((await portFree(port)) ? undefined : port)),
  );
  return occupied.find((port) => port !== undefined);
};

export const waitForPort = async (
  port: number,
  name: string,
  timeoutMs = 60_000,
): Promise<void> => {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (!(await portFree(port))) {
      return;
    }
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 250);
    });
  }
  throw new Error(`${name} did not open port ${port} within ${timeoutMs / 1000}s`);
};

type TrackedChild = {
  child: Subprocess;
  detached: boolean;
};

const children: TrackedChild[] = [];

export type TrackedSpawnOptions = {
  cwd?: string | undefined;
  detached?: boolean | undefined;
};

export const spawnTracked = (
  cmd: string[],
  env?: Record<string, string>,
  options?: TrackedSpawnOptions,
): Subprocess => {
  const child = spawn(cmd, {
    stdout: "inherit",
    stderr: "inherit",
    ...(options?.cwd === undefined ? {} : { cwd: options.cwd }),
    ...(options?.detached === undefined ? {} : { detached: options.detached }),
    env: { ...process.env, ...env },
  });
  children.push({ child, detached: options?.detached === true });
  return child;
};

export const stopChildren = async (): Promise<void> => {
  for (const { child, detached } of children) {
    if (child.exitCode !== null) {
      continue;
    }
    if (detached) {
      try {
        process.kill(-child.pid, "SIGTERM");
      } catch {
        // The process group is already gone.
      }
    } else {
      child.kill("SIGTERM");
    }
  }
  await Promise.all(children.map(async ({ child }) => child.exited.catch(() => 0)));
};

export const run = async (
  cmd: string[],
  env?: Record<string, string>,
  cwd?: string,
): Promise<number> => {
  const child = spawnTracked(cmd, env, { cwd });
  return child.exited;
};

/** Installs the shared SIGINT teardown and exits with `main`'s code. */
export const runMain = async (main: () => Promise<number>): Promise<void> => {
  process.on("SIGINT", () => {
    void (async () => {
      await stopChildren();
      process.exit(130);
    })();
  });
  let code: number;
  try {
    code = await main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    code = 1;
  }
  process.exit(code);
};
