import nodeConsole from "node:console";

import { act, cleanup, configure } from "@testing-library/react";
import { afterEach } from "vite-plus/test";

import { WAIT_TIMEOUT_MS } from "../jest/test-budget.cjs";

// External-store writes are act-worthy updates wherever a test lets them land.
export function actSync(callback: () => void): void {
  act(() => {
    callback();
  });
}

// Every findBy*/waitFor shares the workspace deadline.
configure({ asyncUtilTimeout: WAIT_TIMEOUT_MS });

afterEach(cleanup);

if (globalThis.ResizeObserver === undefined) {
  class ResizeObserverStub implements ResizeObserver {
    observe = (): void => undefined;
    unobserve = (): void => undefined;
    disconnect = (): void => undefined;
  }
  Object.assign(globalThis, { ResizeObserver: ResizeObserverStub });
}

// happy-dom cannot navigate an iframe — page loading is disabled and it offers no setting to
// quiet the path — so every mounted <iframe src> logs a console error no assertion consumes.
const nodeConsoleError: (...args: unknown[]) => void = nodeConsole.error.bind(nodeConsole);
nodeConsole.error = (...args: unknown[]): void => {
  const [first] = args;
  if (
    first !== null &&
    typeof first === "object" &&
    "message" in first &&
    String(first.message).includes("Iframe page loading is disabled")
  ) {
    return;
  }
  nodeConsoleError(...args);
};
