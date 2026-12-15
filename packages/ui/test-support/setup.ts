import { afterEach, vi } from "vite-plus/test";

import { WAIT_TIMEOUT_MS } from "../jest/test-budget.cjs";

// Every awaited condition shares one deadline. vitest has no config knob for the
// vi.waitFor/vi.waitUntil default, so the methods are wrapped once here.
const DEADLINE_WRAPPED = "qntxDeadlineWrapped" as const;

type WaitOptions = { timeout?: number } & Record<string, unknown>;

function withDeadline<R>(
  fn: (callback: () => unknown, options?: WaitOptions) => R,
): typeof fn & { [DEADLINE_WRAPPED]?: true } {
  const wrapped = ((callback: () => unknown, options?: WaitOptions) =>
    fn(callback, { ...options, timeout: options?.timeout ?? WAIT_TIMEOUT_MS })) as typeof fn & {
    [DEADLINE_WRAPPED]?: true;
  };
  wrapped[DEADLINE_WRAPPED] = true;
  return wrapped;
}

if (!(vi.waitFor as unknown as { [DEADLINE_WRAPPED]?: boolean })[DEADLINE_WRAPPED]) {
  vi.waitFor = withDeadline(vi.waitFor) as typeof vi.waitFor;
}
if (!(vi.waitUntil as unknown as { [DEADLINE_WRAPPED]?: boolean })[DEADLINE_WRAPPED]) {
  vi.waitUntil = withDeadline(vi.waitUntil) as typeof vi.waitUntil;
}

// React prints act() warnings to console.error without failing anything. Collecting them turns
// the warning into a test failure — an unflushed update is exactly what makes suites flaky.
const actWarnings: string[] = [];
const realConsoleError = console.error.bind(console);
console.error = (...args: unknown[]) => {
  const text = args.map(String).join(" ");
  if (text.includes("not wrapped in act")) {
    actWarnings.push(text);
  }
  realConsoleError(...args);
};

// Unit tests never touch the network. The guard replaces globalThis.fetch so an unstubbed
// request fails loudly instead of hanging on real egress; tests that exercise fetch stub it
// with vi.stubGlobal (unstubGlobals restores this guard).
const unmockedRequests: string[] = [];
Object.defineProperty(globalThis, "fetch", {
  configurable: true,
  writable: true,
  value: (input: RequestInfo | URL) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    unmockedRequests.push(url);
    throw new Error(`unmocked network request: ${url}`);
  },
});

afterEach(() => {
  vi.useRealTimers();
  const problems: string[] = [];
  if (actWarnings.length > 0) {
    problems.push(`React updates not wrapped in act():\n${actWarnings.join("\n")}`);
    actWarnings.length = 0;
  }
  if (unmockedRequests.length > 0) {
    problems.push(
      `unmocked network requests — stub fetch with vi.stubGlobal:\n${unmockedRequests.join("\n")}`,
    );
    unmockedRequests.length = 0;
  }
  if (problems.length > 0) {
    throw new Error(problems.join("\n\n"));
  }
});
