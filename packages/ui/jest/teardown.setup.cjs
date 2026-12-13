// Runs after every native test. A toast schedules a real 4 s dismiss timer in module state, so a
// test that shows one would leave the timer running into the next test and past the end of the
// worker; dismissing what is still on screen clears it. The module is required inside the hook,
// after the test file's own jest.mock calls, so loading it here never pre-empts a mock of its
// dependencies — and it is the instance the test used, as jest keys modules by path.
const { afterEach, jest: jestGlobals } = require("@jest/globals");
const { act } = require("react");
const { configure } = require("@testing-library/react-native");

const { WAIT_TIMEOUT_MS } = require("./test-budget.cjs");

// Product code defers state writes through plain setTimeout, and gesture-handler's JS side defers
// through setImmediate, so a callback landing between a test's awaited act boundaries prints the
// warning the collector fails on. Scoping every deferred callback keeps the update inside an act
// scope wherever it fires — queueMicrotask included, since a microtask scheduled inside a
// synchronous act still runs after that scope's stack unwinds. A callback that already fires
// inside an act scope runs bare: the warning only triggers when React's shared act queue is null,
// and entering a second act there would interleave scopes and corrupt its bookkeeping. jest's fake
// timers replace the timer globals outright, so a test driving deterministic time keeps full
// control inside its own act calls.
const reactInternals =
  require("react").__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;

/** @param {(...args: unknown[]) => unknown} callback @param {unknown[]} args */
const actScope = (callback, args) => {
  if (globalThis.IS_REACT_ACT_ENVIRONMENT !== true || reactInternals.actQueue !== null) {
    callback(...args);
    return;
  }
  const scope = act(() => callback(...args));
  // A callback returning a promise yields a lazy thenable whose act scope only unwinds when
  // something subscribes — drive it so the scope closes instead of leaking into the next one.
  if (scope !== undefined && typeof scope.then === "function") {
    void (async () => {
      await scope;
    })();
  }
};
const realSetTimeout = globalThis.setTimeout;
globalThis.setTimeout = (callback, ms, ...args) =>
  realSetTimeout(() => actScope(callback, args), ms);

const realSetImmediate = globalThis.setImmediate;
globalThis.setImmediate = (callback, ...args) => realSetImmediate(() => actScope(callback, args));

const realQueueMicrotask = globalThis.queueMicrotask;
globalThis.queueMicrotask = (callback) => realQueueMicrotask(() => actScope(callback, []));

const TOAST = require.resolve("../src/primitives/toast.native.ts");

// Every RNTL findBy*/waitFor shares the workspace deadline.
configure({ asyncUtilTimeout: WAIT_TIMEOUT_MS });

// React prints act() warnings to console.error without failing anything. Collecting them turns
// the warning into a test failure — an unflushed update is exactly what makes suites flaky.
const actWarnings = [];
const realConsoleError = console.error.bind(console);
console.error = (...args) => {
  const text = args.map(String).join(" ");
  if (text.includes("not wrapped in act")) {
    actWarnings.push(text);
  }
  realConsoleError(...args);
};

// Unit tests never touch the network. The guard replaces globalThis.fetch so an unstubbed
// request fails loudly instead of hanging on real egress; tests that exercise fetch stub it with
// jest.spyOn(globalThis, "fetch") or a plain assignment plus their own restore.
const unmockedRequests = [];
globalThis.fetch = (input) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  unmockedRequests.push(url);
  throw new Error(`unmocked network request: ${url}`);
};

afterEach(() => {
  jestGlobals.useRealTimers();
  const { getToasts, toast } = /** @type {typeof import("../src/primitives/toast.native")} */ (
    require(TOAST)
  );
  for (const entry of getToasts()) {
    toast.dismiss(entry.id);
  }

  const problems = [];
  if (actWarnings.length > 0) {
    problems.push(`React updates not wrapped in act():\n${actWarnings.join("\n")}`);
    actWarnings.length = 0;
  }
  if (unmockedRequests.length > 0) {
    problems.push(`unmocked network requests — stub fetch:\n${unmockedRequests.join("\n")}`);
    unmockedRequests.length = 0;
  }
  if (problems.length > 0) {
    throw new Error(problems.join("\n\n"));
  }
});
