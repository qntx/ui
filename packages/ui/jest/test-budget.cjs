// Single source of truth for test deadlines. Unit tests fail on wrong behaviour, never on
// slowness — slowness has its own serial gate (g:perf). On a shared, loaded host every timer
// budget must absorb worst-case scheduling delay, so each deadline below is one generous
// number rather than a per-test guess.
const os = require("node:os");
const path = require("node:path");

// The hang detector for every test and hook: vitest testTimeout/hookTimeout, jest testTimeout
// and bun test --timeout.
const TEST_TIMEOUT_MS = 60_000;

// The deadline of every awaited condition (vi.waitFor/vi.waitUntil, testing-library
// waitFor/findBy*). Shorter than TEST_TIMEOUT_MS so a stuck condition reports its own error
// ("expected X, timed out waiting") instead of an opaque test timeout.
const WAIT_TIMEOUT_MS = 50_000;

// How many worker processes a test runner may spawn. Inside an nx task the host is shared
// with the other tasks nx runs in parallel, so workers are the task's fair share of the
// machine — outside nx the runner default applies. Test targets are driven with
// NX_PARALLEL=1 (g:test, g:affected:test), so one project at a time owns the whole host and
// the fair share is the full availableParallelism(); this is why the formula is correct.
function testWorkers() {
  if (process.env.NX_TASK_TARGET_PROJECT === undefined) {
    return undefined;
  }
  let nxParallel = Number(process.env.NX_PARALLEL);
  if (!Number.isFinite(nxParallel) || nxParallel <= 0) {
    nxParallel = Number(require(path.join(__dirname, "..", "nx.json")).parallel);
  }
  return Math.max(1, Math.floor(os.availableParallelism() / nxParallel));
}

module.exports = { TEST_TIMEOUT_MS, WAIT_TIMEOUT_MS, testWorkers };
