import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  closeSync,
  constants,
  fstatSync,
  openSync,
  readFileSync,
  readSync,
  realpathSync,
  statSync,
} from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";

import { COMPARATOR_LEDGER, COMPARATOR_LEDGER_DATE } from "./comparator-ledger";
import { componentInventory } from "./component-inventory";
import { slug } from "./component-registry";

const DIMENSIONS = new Set([
  "web-headless",
  "styled",
  "cross-platform",
  "native-guidance",
  "accessibility-rule",
]);
const ACCESS = new Set(["runnable", "documentation-only", "excluded"]);
const LICENSE_STATUS = new Set(["open", "restricted", "commercial", "unverified"]);
const EVIDENCE = new Set(["observed", "documented", "uncovered"]);
const REQUIRED_DIMENSIONS = ["web-headless", "styled", "cross-platform", "native-guidance"];
const REQUIRED_DISCOVERED = ["ariakit", "kobalte", "reka-ui", "bits-ui", "daisyui"];
const REQUIRED_LICENSE_CHECKS = ["shopify-polaris", "primevue", "tailwind-plus", "vercel-geist"];
const OUTCOMES = new Set(["win", "loss", "tie", "none"]);
const GAP_STATUSES = new Set(["confirmed", "resolved", "uncovered"]);
const BASELINE_RELATIVE_PATH = "evidence/comparisons/button-baseline.json";
const CANDIDATE_FIXTURES_RELATIVE_PATH = "evidence/comparisons/candidate-gate-fixtures.json";
const NEGATIVE_FIXTURE_CASES: ReadonlyArray<readonly [string, RegExp]> = [
  ["absent-comparator", /absent-comparator/],
  ["substituted-comparator", /absent-comparator/],
  ["mismatched-scenario", /mismatch-scenario/],
  ["mismatched-platform", /mismatch-platform/],
  ["mismatched-viewport", /mismatch-viewport/],
  ["mismatched-locale", /mismatch-locale/],
  ["mismatched-motion", /mismatch-motion/],
  ["stale-head", /stale-head/],
  ["merge-ref-head", /merge-ref|full lowercase commit SHA/],
  ["regression", /regression/],
  ["tie", /tie/],
  ["incomplete-proof", /incomplete-proof/],
  ["uncovered-proof", /uncovered/],
  ["missing-locked-metric", /incomplete-proof/],
  ["null-reference-metric", /must be a finite number/],
  ["wrong-type-boolean", /must be boolean on both sides/],
  ["directory-artifact", /artifacts/],
  ["unblinded-visual-review", /unblinded/],
  ["unswapped-visual-review", /unswapped/],
  ["visual-review-no-comparisons", /no comparison records/],
  ["visual-review-wrong-head", /stale-head/],
  ["missing-independent-repeat", /independent-repeat/],
  ["repeat-no-runs", /no raw runs/],
  ["self-declared-lock", /self-declared-lock/],
  ["unreviewed-state", /unreviewed/],
  ["negative-count", /invalid-count/],
  ["fractional-count", /invalid-count/],
  ["lost-focus", /blocker/],
  ["latency-regression", /regression/],
  ["accidental-action", /blocker/],
  ["replay", /replay/],
  ["visual-loss", /visual/],
  ["wrong-pair", /visual/],
  ["wrong-reveal", /visual/],
  ["wrong-label", /mismatch/],
  ["wrong-component", /component/],
  ["wrong-implementation", /implementation/],
];
const RUN_ORDERS = new Set(["candidate-first", "reference-first"]);
const COMMIT_SHA = /^[0-9a-f]{40}$/;
const REQUIRED_GAP_IDS = [
  "web-pending-focus-disabled",
  "web-pending-state-not-exposed",
  "native-pending-focus",
  "native-busy-state-missing",
  "focus-ring-offset-hardcoded",
  "native-hit-slop-missing",
  "web-press-feedback-and-cancellation",
  "gzip-size-reproducibility",
];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function stringField(
  record: Record<string, unknown>,
  field: string,
  prefix: string,
  errors: string[],
): string | undefined {
  const value = record[field];
  if (typeof value !== "string" || value.trim() === "") {
    errors.push(`${prefix}: missing or empty ${field}`);
    return undefined;
  }
  return value;
}

function httpsField(
  record: Record<string, unknown>,
  field: string,
  prefix: string,
  errors: string[],
): void {
  const value = stringField(record, field, prefix, errors);
  if (value === undefined) {
    return;
  }
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") {
      errors.push(`${prefix}: ${field} must use https`);
    }
  } catch {
    errors.push(`${prefix}: ${field} is not a URL`);
  }
}

export function validateComparatorLedger(input: unknown): string[] {
  const errors: string[] = [];
  if (!Array.isArray(input)) {
    return ["comparator ledger: expected an array"];
  }
  const ids = new Set<string>();
  const dimensions = new Set<string>();
  for (const [index, value] of input.entries()) {
    const prefix = `comparator[${index}]`;
    if (!isRecord(value)) {
      errors.push(`${prefix}: expected an object`);
      continue;
    }
    const id = stringField(value, "id", prefix, errors) ?? `#${index}`;
    const item = `${prefix}(${id})`;
    if (ids.has(id)) {
      errors.push(`${item}: duplicate id`);
    }
    ids.add(id);
    stringField(value, "name", item, errors);
    const dimension = stringField(value, "dimension", item, errors);
    if (dimension !== undefined) {
      if (DIMENSIONS.has(dimension)) {
        dimensions.add(dimension);
      } else {
        errors.push(`${item}: unknown dimension ${dimension}`);
      }
    }
    stringField(value, "version", item, errors);
    const date = stringField(value, "date", item, errors);
    if (date !== undefined && date !== COMPARATOR_LEDGER_DATE) {
      errors.push(`${item}: date must be ${COMPARATOR_LEDGER_DATE}`);
    }
    httpsField(value, "url", item, errors);

    const { license } = value;
    if (isRecord(license)) {
      const status = stringField(license, "status", `${item}.license`, errors);
      if (status !== undefined && !LICENSE_STATUS.has(status)) {
        errors.push(`${item}.license: unknown status ${status}`);
      }
      if (REQUIRED_LICENSE_CHECKS.includes(id) && status === "open") {
        errors.push(`${item}.license: named license restriction is missing`);
      }
      stringField(license, "text", `${item}.license`, errors);
      httpsField(license, "url", `${item}.license`, errors);
      stringField(license, "restriction", `${item}.license`, errors);
    } else {
      errors.push(`${item}: missing license`);
    }

    const access = stringField(value, "access", item, errors);
    if (access !== undefined && !ACCESS.has(access)) {
      errors.push(`${item}: unknown access ${access}`);
    }
    const licenseStatus = isRecord(license) ? license["status"] : undefined;
    if (
      access === "runnable" &&
      (licenseStatus === "restricted" ||
        licenseStatus === "commercial" ||
        licenseStatus === "unverified")
    ) {
      errors.push(
        `${item}: ${licenseStatus} license cannot be a runnable comparator; restricted, commercial and unverified systems stay documentation-only`,
      );
    }
    const { accessReason } = value;
    if (
      (access === "documentation-only" || access === "excluded") &&
      typeof accessReason !== "string"
    ) {
      errors.push(`${item}: missing exclusion or scope reason`);
    } else if (
      (access === "documentation-only" || access === "excluded") &&
      typeof accessReason === "string" &&
      accessReason.trim() === ""
    ) {
      errors.push(`${item}: empty exclusion or scope reason`);
    }
    if (access === "runnable" && accessReason !== undefined) {
      errors.push(`${item}: runnable comparator cannot carry an exclusion reason`);
    }

    const { coverage } = value;
    if (!Array.isArray(coverage) || coverage.length === 0) {
      errors.push(`${item}: missing coverage cells`);
    } else {
      const cells = new Set<string>();
      for (const [cellIndex, cellValue] of coverage.entries()) {
        const cellPrefix = `${item}.coverage[${cellIndex}]`;
        if (!isRecord(cellValue)) {
          errors.push(`${cellPrefix}: expected an object`);
          continue;
        }
        const cell = stringField(cellValue, "cell", cellPrefix, errors);
        if (cell !== undefined) {
          if (cells.has(cell)) {
            errors.push(`${cellPrefix}: duplicate cell ${cell}`);
          }
          cells.add(cell);
        }
        const evidence = stringField(cellValue, "evidence", cellPrefix, errors);
        if (evidence !== undefined && !EVIDENCE.has(evidence)) {
          errors.push(`${cellPrefix}: unknown evidence tag ${evidence}`);
        }
        if (access !== "runnable" && evidence === "observed") {
          errors.push(`${cellPrefix}: observations require runnable access`);
        }
        stringField(cellValue, "note", cellPrefix, errors);
      }
    }
  }
  for (const dimension of REQUIRED_DIMENSIONS) {
    if (!dimensions.has(dimension)) {
      errors.push(`comparator ledger: missing ${dimension} coverage`);
    }
  }
  for (const id of REQUIRED_DISCOVERED) {
    if (!ids.has(id)) {
      errors.push(`comparator ledger: missing discovered leader ${id}`);
    }
  }
  for (const id of REQUIRED_LICENSE_CHECKS) {
    if (!ids.has(id)) {
      errors.push(`comparator ledger: missing license-restricted reference ${id}`);
    }
  }
  return errors;
}

type LockedCriterion = { id: string; cell: string; metric: string; predeclaredWin: boolean } & (
  | { kind: "candidate-margin-lower"; margin: number; comparator: string }
  | { kind: "candidate-not-above-reference"; tolerance: number; comparator: string }
  | { kind: "candidate-equals"; value: boolean | number }
  | { kind: "candidate-at-least"; value: number }
);

type ComparisonLock = {
  readonly platform: string;
  readonly reference: { comparator: string; version: string; implementation: string };
  readonly component: string;
  readonly implementation: string;
  readonly baselineHead: string;
  readonly repeatCount: number;
  readonly taskId: string;
  readonly task: Record<string, unknown>;
  readonly requiredCells: ReadonlySet<string>;
  readonly criteria: ReadonlyArray<LockedCriterion>;
};

// Nonzero numeric targets are floors. Counts of errors and movement must be zero.
const behaviorTargets: Readonly<Record<string, Record<string, boolean | number>>> = {
  "pending-focus": {
    pendingDisabled: false,
    focusLostDuringPending: false,
    recoveryActions: 0,
    repeatedActivations: 0,
  },
  keyboard: { wrongActivations: 0, lostInputCount: 0 },
  "target-size": { saveTargetWidthPx: 24, saveTargetHeightPx: 24 },
  cancellation: { dragOutsideActivations: 0 },
  announcements: { liveUpdateCount: 1, nameContinuity: true },
  "long-text": { labelFullyVisible: true, adjacentMovementPx: 0 },
  "press-feedback": { pressFeedbackDistinct: true },
};

function parseLockedCriteria(input: unknown, prefix: string, errors: string[]): LockedCriterion[] {
  const criteria: LockedCriterion[] = [];
  if (!Array.isArray(input) || input.length === 0) {
    errors.push(`${prefix}: missing locked criteria`);
    return criteria;
  }
  const ids = new Set<string>();
  const metrics = new Set<string>();
  for (const [index, value] of input.entries()) {
    const row = `${prefix}[${index}]`;
    if (!isRecord(value)) {
      errors.push(`${row}: expected an object`);
      continue;
    }
    const id = stringField(value, "id", row, errors);
    const cell = stringField(value, "cell", row, errors);
    const metric = stringField(value, "metric", row, errors);
    if (!id || !cell || !metric) {
      continue;
    }
    if (ids.has(id) || metrics.has(metric)) {
      errors.push(`${row}: duplicate criterion or metric`);
    }
    ids.add(id);
    metrics.add(metric);
    const { kind, margin, tolerance, comparator, predeclaredWin } = value;
    if (predeclaredWin !== undefined && typeof predeclaredWin !== "boolean") {
      errors.push(`${row}: invalid predeclaredWin`);
    }
    const fields = { id, cell, metric, predeclaredWin: predeclaredWin === true };
    if (kind === "candidate-margin-lower" || kind === "candidate-not-above-reference") {
      if (typeof comparator !== "string" || !comparator.trim()) {
        errors.push(`${row}: comparative criterion must bind a preselected comparator`);
      } else if (kind === "candidate-margin-lower") {
        if (typeof margin === "number" && Number.isFinite(margin) && margin > 0) {
          criteria.push({ ...fields, kind, margin, comparator });
        } else {
          errors.push(`${row}: margin must be positive`);
        }
      } else if (typeof tolerance === "number" && Number.isFinite(tolerance) && tolerance >= 0) {
        criteria.push({ ...fields, kind, tolerance, comparator });
      } else {
        errors.push(`${row}: invalid tolerance`);
      }
      continue;
    }
    if (comparator !== undefined) {
      errors.push(`${row}: absolute criterion cannot bind a comparator`);
    }
    const target = value["value"];
    if (
      kind === "candidate-equals" &&
      (typeof target === "boolean" || (typeof target === "number" && Number.isFinite(target)))
    ) {
      criteria.push({ ...fields, kind, value: target });
    } else if (
      kind === "candidate-at-least" &&
      typeof target === "number" &&
      Number.isFinite(target)
    ) {
      criteria.push({ ...fields, kind, value: target });
    } else {
      errors.push(`${row}: unknown criterion kind or invalid equality value or numeric floor`);
    }
  }
  return criteria;
}

function parseComparisonLock(study: unknown, errors: string[]): ComparisonLock | undefined {
  if (!isRecord(study)) {
    errors.push("[comparison/missing-lock] baseline study is not an object");
    return undefined;
  }
  const task = isRecord(study["task"]) ? study["task"] : undefined;
  const lock = isRecord(study["lock"]) ? study["lock"] : undefined;
  if (task === undefined || lock === undefined) {
    errors.push("[comparison/missing-lock] baseline study has no predeclared task and lock");
    return undefined;
  }
  const reference = recordField(lock, "reference", "lock", errors);
  if (!reference) {
    return undefined;
  }
  const comparator = stringField(reference, "comparator", "reference", errors);
  const entry = COMPARATOR_LEDGER.find((item) => item.id === comparator);
  const choice = stringField(reference, "implementation", "reference", errors);
  if (!entry || !choice || entry.access !== "runnable") {
    errors.push("baseline.lock: invalid reference");
    return undefined;
  }
  const subject = recordField(study, "subject", "baseline", errors);
  if (!subject) {
    return undefined;
  }
  const component = stringField(study, "component", "baseline", errors);
  const implementation = stringField(subject, "implementation", "baseline.subject", errors);
  const baselineHead = stringField(subject, "head", "baseline.subject", errors);
  const taskId = stringField(task, "id", "baseline.task", errors);
  const platform = stringField(lock, "platform", "baseline.lock", errors);
  const primaryMetric = stringField(lock, "primaryMetric", "baseline.lock", errors);
  const { meaningfulMargin } = lock;
  const { repeatCount } = task;
  if (!component || !implementation || !baselineHead || !taskId || !platform || !primaryMetric) {
    return undefined;
  }
  if (
    typeof meaningfulMargin !== "number" ||
    !Number.isFinite(meaningfulMargin) ||
    meaningfulMargin <= 0 ||
    typeof repeatCount !== "number" ||
    !Number.isSafeInteger(repeatCount) ||
    repeatCount < 2
  ) {
    errors.push("baseline.lock: invalid meaningful margin or paired repeat count");
    return undefined;
  }
  const requiredCells = new Set<string>();
  if (Array.isArray(task["requiredCells"])) {
    for (const cell of task["requiredCells"]) {
      if (typeof cell === "string") {
        requiredCells.add(cell);
      }
    }
  }
  const criteria = parseLockedCriteria(lock["criteria"], "baseline.lock.criteria", errors);
  for (const criterion of criteria) {
    if ("comparator" in criterion && criterion.comparator !== entry.id) {
      errors.push(`baseline.lock: unbound comparator ${criterion.comparator}`);
    }
    if (!requiredCells.has(criterion.cell)) {
      errors.push(
        `baseline.lock.criteria: criterion cell ${criterion.cell} is not a required cell`,
      );
    }
  }
  const wins = criteria.filter((criterion) => criterion.predeclaredWin);
  if (wins.length === 1) {
    const [win] = wins;
    if (
      win !== undefined &&
      (win.kind !== "candidate-margin-lower" ||
        win.metric !== primaryMetric ||
        win.margin !== meaningfulMargin)
    ) {
      errors.push(
        "baseline.lock: predeclared win must be the locked primary metric at the locked meaningful margin",
      );
    }
  } else {
    errors.push("baseline.lock: exactly one predeclared meaningful win is required");
  }
  return {
    platform,
    reference: { comparator: entry.id, version: entry.version, implementation: choice },
    component,
    implementation,
    baselineHead,
    repeatCount,
    taskId,
    task,
    requiredCells,
    criteria,
  };
}

export function validateCoverageOutcomes(input: unknown): string[] {
  if (!Array.isArray(input)) {
    return ["coverage outcomes: expected an array"];
  }
  const errors: string[] = [];
  for (const [index, value] of input.entries()) {
    const prefix = `coverage outcome[${index}]`;
    if (!isRecord(value)) {
      errors.push(`${prefix}: expected an object`);
      continue;
    }
    const cell =
      typeof value["cell"] === "string" && value["cell"].trim() !== ""
        ? value["cell"]
        : `#${index}`;
    const { coverage } = value;
    const { outcome } = value;
    if (typeof coverage !== "string" || !EVIDENCE.has(coverage)) {
      errors.push(`${cell}: unknown coverage tag`);
    }
    if (typeof outcome !== "string" || !OUTCOMES.has(outcome)) {
      errors.push(`${cell}: unknown outcome`);
    }
    if (coverage === "uncovered" && outcome === "win") {
      errors.push(`${cell}: uncovered evidence cannot be recorded as a win`);
    }
  }
  return errors;
}

function recordField(
  record: Record<string, unknown>,
  field: string,
  prefix: string,
  errors: string[],
): Record<string, unknown> | undefined {
  const value = record[field];
  if (!isRecord(value)) {
    errors.push(`${prefix}: missing ${field}`);
    return undefined;
  }
  return value;
}

function exactField(
  record: Record<string, unknown>,
  field: string,
  expected: string,
  prefix: string,
  errors: string[],
): void {
  const value = stringField(record, field, prefix, errors);
  if (value !== undefined && value !== expected) {
    errors.push(`${prefix}: ${field} must be ${expected}`);
  }
}

function stringArrayField(
  record: Record<string, unknown>,
  field: string,
  prefix: string,
  errors: string[],
): string[] {
  const value = record[field];
  if (!Array.isArray(value) || value.length === 0) {
    errors.push(`${prefix}: missing or empty ${field}`);
    return [];
  }
  const result: string[] = [];
  for (const [index, item] of value.entries()) {
    if (typeof item === "string" && item.trim() !== "") {
      result.push(item);
    } else {
      errors.push(`${prefix}.${field}[${index}]: expected a nonempty string`);
    }
  }
  return result;
}

function positiveIntegerField(
  record: Record<string, unknown>,
  field: string,
  prefix: string,
  errors: string[],
): void {
  const value = record[field];
  if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
    errors.push(`${prefix}: ${field} must be a positive integer`);
  }
}

export function validateButtonBaselineStudy(input: unknown): string[] {
  const errors: string[] = [];
  parseStudy(input, errors);
  return errors;
}

function parseStudy(input: unknown, errors: string[]): ComparisonLock | undefined {
  if (!isRecord(input)) {
    errors.push("[comparison/schema] Button baseline study: expected an object");
    return undefined;
  }
  exactField(input, "schema", "qntx-ui-button-baseline/v1", "button baseline", errors);
  exactField(input, "date", "2026-12-25", "button baseline", errors);
  exactField(input, "component", "Button", "button baseline", errors);

  const subject = recordField(input, "subject", "button baseline", errors);
  if (subject !== undefined) {
    const head = stringField(subject, "head", "button baseline.subject", errors);
    if (head !== undefined && !COMMIT_SHA.test(head)) {
      errors.push("button baseline.subject: head must be a full lowercase commit SHA");
    }
    exactField(
      subject,
      "implementation",
      "packages/ui/src/components/button.tsx",
      "button baseline.subject",
      errors,
    );
    stringField(subject, "revisionNote", "button baseline.subject", errors);
  }

  const task = recordField(input, "task", "button baseline", errors);
  const requiredCells = new Set<string>();
  if (task !== undefined) {
    exactField(task, "id", "slow-validation-dialog", "button baseline.task", errors);
    exactField(
      task,
      "source",
      "https://github.com/qntx/ui/issues/66#issuecomment-8058919297",
      "button baseline.task",
      errors,
    );
    for (const field of [
      "summary",
      "locale",
      "viewport",
      "motion",
      "saveLabel",
      "cancelLabel",
      "implementationChoice",
      "primaryOutcome",
      "meaningfulMargin",
    ]) {
      stringField(task, field, "button baseline.task", errors);
    }
    positiveIntegerField(task, "repeatCount", "button baseline.task", errors);
    const service = recordField(task, "service", "button baseline.task", errors);
    if (service !== undefined) {
      positiveIntegerField(service, "latencyMs", "button baseline.task.service", errors);
      stringField(service, "firstResult", "button baseline.task.service", errors);
      stringField(service, "retryResult", "button baseline.task.service", errors);
    }
    for (const cell of stringArrayField(task, "requiredCells", "button baseline.task", errors)) {
      requiredCells.add(cell);
    }
  }
  for (const cell of Object.keys(behaviorTargets)) {
    if (!requiredCells.has(cell)) {
      errors.push(`button baseline.task: missing required cell ${cell}`);
    }
  }

  const { platforms } = input;
  if (!Array.isArray(platforms) || platforms.length === 0) {
    errors.push("button baseline: missing platforms");
  } else {
    const seen = new Set<string>();
    for (const [index, value] of platforms.entries()) {
      const prefix = `button baseline.platforms[${index}]`;
      if (!isRecord(value)) {
        errors.push(`${prefix}: expected an object`);
        continue;
      }
      const platform = stringField(value, "platform", prefix, errors) ?? `#${index}`;
      seen.add(platform);
      const status = stringField(value, "status", `${prefix}(${platform})`, errors);
      if (platform === "web") {
        if (status !== "measured") {
          errors.push(`${prefix}: web baseline must be measured`);
        }
        stringField(value, "viewport", `${prefix}(${platform})`, errors);
        stringField(value, "locale", `${prefix}(${platform})`, errors);
        stringField(value, "motion", `${prefix}(${platform})`, errors);
        stringArrayField(value, "evidence", `${prefix}(${platform})`, errors);
      } else if (platform === "ios" || platform === "android") {
        if (status !== "uncovered") {
          errors.push(`${prefix}: ${platform} must remain uncovered until #34/#48`);
        }
        stringField(value, "reason", `${prefix}(${platform})`, errors);
      } else {
        errors.push(`${prefix}: unknown platform ${platform}`);
      }
    }
    for (const platform of ["web", "ios", "android"]) {
      if (!seen.has(platform)) {
        errors.push(`button baseline: missing ${platform} platform`);
      }
    }
  }

  const findings = input["comparatorFindings"];
  if (!Array.isArray(findings) || findings.length === 0) {
    errors.push("button baseline: missing comparator findings");
  } else {
    const findingCells = new Set<string>();
    for (const [index, value] of findings.entries()) {
      const prefix = `button baseline.comparatorFindings[${index}]`;
      if (!isRecord(value)) {
        errors.push(`${prefix}: expected an object`);
        continue;
      }
      const id = stringField(value, "id", prefix, errors);
      const cell = stringField(value, "cell", prefix, errors);
      const evidence = stringField(value, "evidence", prefix, errors);
      const entry = COMPARATOR_LEDGER.find((row) => row.id === id);
      const coverage = entry?.coverage.find((row) => row.cell === cell);
      if (
        !entry ||
        entry.access === "excluded" ||
        !coverage ||
        coverage.evidence === "uncovered" ||
        evidence !== coverage.evidence ||
        (evidence === "observed" && entry.access !== "runnable")
      ) {
        errors.push(`${prefix}: unsupported evidence for ${String(id)}/${String(cell)}`);
      } else {
        findingCells.add(coverage.cell);
      }
      stringField(value, "finding", prefix, errors);
      stringField(value, "strongestResult", prefix, errors);
    }
    for (const cell of requiredCells) {
      if (!findingCells.has(cell)) {
        errors.push(`button baseline: missing comparator finding for ${cell}`);
      }
    }
  }

  const behavior = input["currentBehavior"];
  if (!Array.isArray(behavior) || behavior.length === 0) {
    errors.push("button baseline: missing currentBehavior");
  } else {
    errors.push(...validateCoverageOutcomes(behavior));
    const cells = new Set<string>();
    for (const [index, value] of behavior.entries()) {
      const prefix = `button baseline.currentBehavior[${index}]`;
      if (!isRecord(value)) {
        continue;
      }
      const cell = stringField(value, "cell", prefix, errors);
      if (cell !== undefined) {
        if (cells.has(cell)) {
          errors.push(`${prefix}: duplicate behavior cell ${cell}`);
        }
        cells.add(cell);
      }
      stringField(value, "observation", prefix, errors);
      stringArrayField(value, "evidence", prefix, errors);
      if (value["outcome"] === "win" || value["outcome"] === "tie") {
        errors.push(`${prefix}: unpaired baseline cannot establish a win or tie`);
      }
      if (value["outcome"] === "loss") {
        stringField(value, "loss", prefix, errors);
      } else if (value["loss"] !== undefined) {
        errors.push(`${prefix}: loss text requires outcome loss`);
      }
      if (!cell || cell === "bundle-size") {
        continue;
      }
      const targets = behaviorTargets[cell];
      const metrics = recordField(value, "metrics", prefix, errors);
      if (!targets || !Object.hasOwn(behaviorTargets, cell)) {
        errors.push(`${prefix}: unknown behavior cell ${cell}`);
        continue;
      }
      if (!metrics) {
        continue;
      }
      if (value["coverage"] !== "observed") {
        errors.push(`${prefix}: measured web behavior must be observed`);
      }
      for (const [key, target] of Object.entries(targets)) {
        const actual = metrics[key];
        if (
          typeof actual !== typeof target ||
          (typeof actual === "number" && (!Number.isFinite(actual) || actual < 0))
        ) {
          errors.push(`${prefix}: invalid metric ${key}`);
          continue;
        }
        const adverse =
          typeof target === "number" && target > 0 && typeof actual === "number"
            ? actual < target
            : actual !== target;
        if (adverse && value["outcome"] !== "loss") {
          errors.push(`${prefix}: adverse observation ${key} requires a loss`);
        }
      }
    }
    for (const cell of requiredCells) {
      if (!cells.has(cell)) {
        errors.push(`button baseline: missing behavior for ${cell}`);
      }
    }
  }

  const { gaps } = input;
  if (!Array.isArray(gaps) || gaps.length === 0) {
    errors.push("button baseline: missing gap list");
  } else {
    const ids = new Set<string>();
    for (const [index, value] of gaps.entries()) {
      const prefix = `button baseline.gaps[${index}]`;
      if (!isRecord(value)) {
        errors.push(`${prefix}: expected an object`);
        continue;
      }
      const id = stringField(value, "id", prefix, errors);
      if (id !== undefined) {
        if (ids.has(id)) {
          errors.push(`${prefix}: duplicate gap ${id}`);
        }
        ids.add(id);
      }
      const status = stringField(value, "status", prefix, errors);
      if (status !== undefined && !GAP_STATUSES.has(status)) {
        errors.push(`${prefix}: unknown gap status ${status}`);
      }
      stringField(value, "current", prefix, errors);
      stringField(value, "reference", prefix, errors);
      stringField(value, "consequence", prefix, errors);
      stringArrayField(value, "evidence", prefix, errors);
    }
    for (const id of REQUIRED_GAP_IDS) {
      if (!ids.has(id)) {
        errors.push(`button baseline: missing required gap ${id}`);
      }
    }
  }

  const { alternatives } = input;
  if (!Array.isArray(alternatives) || alternatives.length === 0) {
    errors.push("button baseline: missing alternatives");
  } else {
    let selected = 0;
    for (const [index, value] of alternatives.entries()) {
      const prefix = `button baseline.alternatives[${index}]`;
      if (!isRecord(value)) {
        errors.push(`${prefix}: expected an object`);
        continue;
      }
      stringField(value, "id", prefix, errors);
      const decision = stringField(value, "decision", prefix, errors);
      if (decision === "selected") {
        selected += 1;
      } else if (decision !== "rejected") {
        errors.push(`${prefix}: decision must be selected or rejected`);
      }
      stringField(value, "summary", prefix, errors);
      stringField(value, "reason", prefix, errors);
    }
    if (selected !== 1) {
      errors.push("button baseline: exactly one alternative must be selected");
    }
  }

  const selectedChange = recordField(input, "selectedChange", "button baseline", errors);
  if (selectedChange !== undefined) {
    stringField(selectedChange, "summary", "button baseline.selectedChange", errors);
    if (selectedChange["ownerIssue"] !== 48) {
      errors.push("button baseline.selectedChange: ownerIssue must be 48");
    }
    stringArrayField(selectedChange, "tradeoffs", "button baseline.selectedChange", errors);
    stringArrayField(selectedChange, "failureCases", "button baseline.selectedChange", errors);
    stringArrayField(selectedChange, "tests", "button baseline.selectedChange", errors);
    stringArrayField(selectedChange, "evidencePaths", "button baseline.selectedChange", errors);
  }

  const { evidence } = input;
  if (!Array.isArray(evidence) || evidence.length === 0) {
    errors.push("button baseline: missing evidence");
  } else {
    for (const [index, value] of evidence.entries()) {
      const prefix = `button baseline.evidence[${index}]`;
      if (!isRecord(value)) {
        errors.push(`${prefix}: expected an object`);
        continue;
      }
      stringField(value, "kind", prefix, errors);
      stringField(value, "command", prefix, errors);
      const head = stringField(value, "head", prefix, errors);
      if (head !== undefined && !COMMIT_SHA.test(head)) {
        errors.push(`${prefix}: head must be a full lowercase commit SHA`);
      }
      stringField(value, "result", prefix, errors);
      stringArrayField(value, "artifacts", prefix, errors);
    }
  }

  const { uncovered } = input;
  if (
    !Array.isArray(uncovered) ||
    uncovered.some((item) => typeof item !== "string" || item.trim() === "")
  ) {
    errors.push("button baseline: uncovered must be nonempty strings");
  } else {
    const text = uncovered.join("\n").toLowerCase();
    for (const required of ["ios", "android", "screen-reader", "rendered comparator"]) {
      if (!text.includes(required)) {
        errors.push(`button baseline.uncovered: missing ${required}`);
      }
    }
  }

  const lock = parseComparisonLock(input, errors);
  if (lock !== undefined && lock.criteria.length > 0) {
    const ledgerById = new Map(COMPARATOR_LEDGER.map((entry) => [entry.id, entry]));
    for (const criterion of lock.criteria) {
      if (!("comparator" in criterion)) {
        continue;
      }
      const entry = ledgerById.get(criterion.comparator);
      if (entry === undefined) {
        errors.push(`baseline.lock: bound comparator ${criterion.comparator} is not in the ledger`);
        continue;
      }
      if (entry.access !== "runnable") {
        errors.push(
          `baseline.lock: bound comparator ${criterion.comparator} is ${entry.access}, not runnable`,
        );
      }
      const coverage = entry.coverage.find((row) => row.cell === criterion.cell);
      if (coverage === undefined || coverage.evidence === "uncovered") {
        errors.push(
          `baseline.lock: comparator ${criterion.comparator} is uncovered for locked cell ${criterion.cell}`,
        );
      }
    }
  }

  const verdict = recordField(input, "verdict", "button baseline", errors);
  if (verdict !== undefined) {
    if (verdict["candidatePass"] !== false) {
      errors.push("button baseline.verdict: candidate pass must be false for a baseline study");
    }
    stringField(verdict, "summary", "button baseline.verdict", errors);
    stringArrayField(verdict, "blockers", "button baseline.verdict", errors);
  }
  return lock;
}

function evidencePath(reference: string): string | undefined {
  const match = /^([^:]+?)(?::\d[\d,-]*)?$/.exec(reference);
  return match?.[1];
}

function checkEvidenceReference(
  root: string,
  reference: string,
  prefix: string,
  errors: string[],
): void {
  const path = evidencePath(reference);
  if (path === undefined || isAbsolute(path) || path.split("/").includes("..")) {
    errors.push(`${prefix}: unsafe evidence path ${reference}`);
    return;
  }
  let stats;
  try {
    stats = statSync(join(root, path));
  } catch {
    errors.push(`${prefix}: missing evidence path ${path}`);
    return;
  }
  if (!stats.isFile() || stats.size === 0) {
    errors.push(`${prefix}: evidence path ${path} is not a nonempty file`);
  }
}

function checkEvidenceReferences(root: string, study: unknown): string[] {
  const errors: string[] = [];
  if (!isRecord(study)) {
    return errors;
  }
  const checkArray = (value: unknown, prefix: string): void => {
    if (!Array.isArray(value)) {
      return;
    }
    for (const [index, item] of value.entries()) {
      if (typeof item === "string" && item.trim() !== "") {
        checkEvidenceReference(root, item, `${prefix}[${index}]`, errors);
      }
    }
  };
  if (isRecord(study["selectedChange"])) {
    checkArray(
      study["selectedChange"]["evidencePaths"],
      "button baseline.selectedChange.evidencePaths",
    );
  }
  for (const [field, arrayName] of [
    ["evidence", "artifacts"],
    ["currentBehavior", "evidence"],
    ["gaps", "evidence"],
    ["platforms", "evidence"],
  ] as const) {
    const rows = study[field];
    if (!Array.isArray(rows)) {
      continue;
    }
    for (const [rowIndex, row] of rows.entries()) {
      if (isRecord(row)) {
        checkArray(row[arrayName], `button baseline.${field}[${rowIndex}].${arrayName}`);
      }
    }
  }
  return errors;
}

const counts = new Set([
  "recoveryActions",
  "addedNavigationActions",
  "wrongActivations",
  "repeatedActivations",
  "dragOutsideActivations",
  "lostInputCount",
  "usefulAnnouncementCount",
]);

function validateRunMetrics(
  run: Record<string, unknown>,
  criteria: ReadonlyArray<LockedCriterion>,
  prefix: string,
  errors: string[],
) {
  const candidate = recordField(run, "candidate", prefix, errors);
  const reference = recordField(run, "reference", prefix, errors);
  if (!candidate || !reference) {
    return;
  }
  for (const criterion of criteria) {
    const { metric, id, kind } = criterion;
    const actual = candidate[metric];
    const other = reference[metric];
    if (actual === undefined || other === undefined) {
      errors.push(`[comparison/incomplete-proof] ${prefix} missing locked metric ${metric}`);
      continue;
    }
    if (kind === "candidate-equals" && typeof criterion.value === "boolean") {
      if (typeof actual !== "boolean" || typeof other !== "boolean") {
        errors.push(`${prefix}: ${metric} must be boolean on both sides`);
      } else if (actual !== criterion.value) {
        errors.push(`[comparison/blocker] ${id} fails in ${prefix}`);
      }
      continue;
    }
    if (
      typeof actual !== "number" ||
      typeof other !== "number" ||
      !Number.isFinite(actual) ||
      !Number.isFinite(other)
    ) {
      errors.push(`${prefix}: ${metric} must be a finite number on both sides`);
      continue;
    }
    if (
      actual < 0 ||
      other < 0 ||
      (counts.has(metric) && (!Number.isSafeInteger(actual) || !Number.isSafeInteger(other)))
    ) {
      errors.push(`[comparison/invalid-count] ${metric} in ${prefix}`);
    } else if (
      kind === "candidate-equals" &&
      (actual !== criterion.value || (counts.has(metric) && other !== criterion.value))
    ) {
      errors.push(`[comparison/blocker] ${id} fails in ${prefix}`);
    } else if (kind === "candidate-at-least" && actual < criterion.value) {
      errors.push(`[comparison/blocker] ${id} fails in ${prefix}`);
    } else if (kind === "candidate-not-above-reference" && actual > other + criterion.tolerance) {
      errors.push(`[comparison/regression] ${id} regresses in ${prefix}`);
    } else if (kind === "candidate-margin-lower" && other - actual < criterion.margin) {
      errors.push(`[comparison/tie] ${id} has no meaningful win in ${prefix}`);
    }
  }
  for (const side of [candidate, reference]) {
    if (Object.keys(side).length !== criteria.length) {
      errors.push(`[comparison/incomplete-proof] ${prefix} metrics differ from the lock`);
    }
  }
}

function checkFields(
  row: Record<string, unknown>,
  allowed: string[],
  prefix: string,
  errors: string[],
) {
  for (const key of Object.keys(row)) {
    if (!allowed.includes(key)) {
      errors.push(`${prefix}: unexpected field ${key}`);
    }
  }
}

function validateRuns(
  record: Record<string, unknown>,
  lock: ComparisonLock,
  head: string,
  seen: Set<string>,
  errors: string[],
) {
  const producer = stringField(record, "producer", "capture", errors);
  const { runs } = record;
  if (!Array.isArray(runs) || runs.length !== lock.repeatCount) {
    errors.push("[comparison/incomplete-proof] no raw runs or incorrect paired count");
    return;
  }
  const orders = new Set<string>();
  for (const [index, run] of runs.entries()) {
    const row = `runs[${index}]`;
    if (!isRecord(run)) {
      errors.push(`${row}: expected a paired capture`);
      continue;
    }
    checkFields(run, ["repeat", "order", "capture", "candidate", "reference"], row, errors);
    if (run["repeat"] !== index + 1) {
      errors.push(`${row}: incorrect repeat number`);
    }
    const { order } = run;
    if (typeof order !== "string" || !RUN_ORDERS.has(order)) {
      errors.push(`${row}: unknown order`);
    } else {
      orders.add(order);
    }
    const capture = recordField(run, "capture", row, errors);
    if (capture) {
      const id = stringField(capture, "id", row, errors);
      const at = stringField(capture, "capturedAt", row, errors);
      if (
        !id ||
        !at ||
        !/^[a-z0-9-]+$/.test(id) ||
        !Number.isFinite(Date.parse(at)) ||
        seen.has(id) ||
        seen.has(at) ||
        !isDeepStrictEqual(capture, {
          id,
          capturedAt: at,
          producer,
          head,
          component: lock.component,
          scenario: lock.taskId,
        })
      ) {
        errors.push(`[comparison/replay] ${row} missing, unrelated or reused capture`);
      } else {
        seen.add(id);
        seen.add(at);
      }
    }
    validateRunMetrics(run, lock.criteria, row, errors);
  }
  if (orders.size !== RUN_ORDERS.size) {
    errors.push("[comparison/unswapped-visual-review] run order did not reverse");
  }
}

function validateVisualReview(
  review: Record<string, unknown>,
  lock: ComparisonLock,
  head: string,
  reference: string,
  errors: string[],
) {
  checkFields(
    review,
    ["blinded", "orderSwapped", "reviewedHead", "comparisons", "labelsAfterReview"],
    "visual review",
    errors,
  );
  if (review["blinded"] !== true) {
    errors.push("[comparison/unblinded] review must be blind");
  }
  if (review["orderSwapped"] !== true) {
    errors.push("[comparison/unswapped] reverse the order");
  }
  if (review["reviewedHead"] !== head) {
    errors.push("[comparison/stale-head] visual review head mismatch");
  }
  const labels = recordField(review, "labelsAfterReview", "visual review", errors);
  if (!labels) {
    return;
  }
  const frames = new Map<string, string>();
  const identities = { old: lock.baselineHead, new: head, reference };
  checkFields(labels, Object.keys(identities), "visual review", errors);
  for (const [role, identity] of Object.entries(identities)) {
    const frame = recordField(labels, role, "visual review", errors);
    if (!frame) {
      continue;
    }
    const data = stringField(frame, "png", "visual review", errors);
    if (!data) {
      continue;
    }
    const bytes = Buffer.from(data, "base64");
    const id = createHash("sha256").update(bytes).digest("hex");
    if (
      bytes.length < 33 ||
      bytes.toString("hex", 0, 16) !== "89504e470d0a1a0a0000000d49484452" ||
      bytes.toString("hex", bytes.length - 12) !== "0000000049454e44ae426082" ||
      `${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}` !== lock.task["viewport"] ||
      data !== bytes.toString("base64") ||
      !isDeepStrictEqual(frame, {
        identity,
        png: data,
        component: lock.component,
        scenario: lock.taskId,
      }) ||
      frames.has(id)
    ) {
      errors.push(`[comparison/visual] unrelated or duplicate ${role} capture`);
    }
    frames.set(id, role);
  }
  const { comparisons } = review;
  if (!Array.isArray(comparisons) || comparisons.length !== 2) {
    errors.push("[comparison/visual] no comparison records in both orders");
    return;
  }
  const orders = new Set<string>();
  for (const row of comparisons) {
    if (!isRecord(row)) {
      errors.push("[comparison/visual] invalid blind score");
      continue;
    }
    checkFields(row, ["artifacts", "leftScore", "observation"], "visual review", errors);
    stringField(row, "observation", "visual review", errors);
    const ids = stringArrayField(row, "artifacts", "visual review", errors);
    const order = ids.map((id) => frames.get(id)).join("/");
    if (order !== "new/reference" && order !== "reference/new") {
      errors.push("[comparison/visual] unrelated blind artifacts");
    } else if (row["leftScore"] !== (order === "new/reference" ? 1 : -1)) {
      errors.push("[comparison/visual] missing score, tie or visual loss");
    }
    orders.add(order);
  }
  if (orders.size !== 2) {
    errors.push("[comparison/unswapped] blind inputs must reverse");
  }
}

function validateCandidateProof(input: unknown, lock: ComparisonLock, head: string): string[] {
  const errors: string[] = [];
  if (!isRecord(input)) {
    return ["[comparison/malformed-record] expected a candidate object"];
  }
  checkFields(
    input,
    [
      "schema",
      "component",
      "subject",
      "execution",
      "references",
      "cellProofs",
      "producer",
      "runs",
      "visualReview",
      "independentRepeat",
      "review",
    ],
    "candidate",
    errors,
  );
  if (
    input["task"] !== undefined ||
    input["criteria"] !== undefined ||
    input["lock"] !== undefined
  ) {
    errors.push(
      "[comparison/self-declared-lock] criteria and task must come from the tracked study",
    );
  }
  exactField(input, "schema", "qntx-ui-comparison-proof/v3", "candidate", errors);
  exactField(input, "component", lock.component, "candidate", errors);
  const subject = recordField(input, "subject", "candidate", errors);
  if (subject) {
    checkFields(subject, ["head", "implementation"], "subject", errors);
    exactField(subject, "implementation", lock.implementation, "subject", errors);
    if (subject["head"] !== head) {
      errors.push(
        "[comparison/stale-head] full lowercase commit SHA must match trusted head, never a merge-ref",
      );
    }
  }
  const execution = recordField(input, "execution", "candidate", errors);
  if (execution) {
    const expected = {
      scenario: lock.taskId,
      platform: lock.platform,
      viewport: lock.task["viewport"],
      locale: lock.task["locale"],
      motion: lock.task["motion"],
      service: lock.task["service"],
      saveLabel: lock.task["saveLabel"],
      cancelLabel: lock.task["cancelLabel"],
      implementationChoice: lock.task["implementationChoice"],
    };
    checkFields(execution, Object.keys(expected), "execution", errors);
    for (const [key, value] of Object.entries(expected)) {
      if (!isDeepStrictEqual(execution[key], value)) {
        errors.push(`[comparison/mismatch-${key}] execution differs from lock`);
      }
    }
  }
  const seen = new Set<string>();
  validateRuns(input, lock, head, seen, errors);
  const repeat = input["independentRepeat"];
  if (!isRecord(repeat) || repeat["head"] !== head || repeat["producer"] === input["producer"]) {
    errors.push("[comparison/independent-repeat] require separate producer on same head");
  } else {
    checkFields(repeat, ["head", "producer", "runs"], "independent repeat", errors);
    validateRuns(repeat, lock, head, seen, errors);
  }
  const { references, cellProofs } = input;
  if (!isDeepStrictEqual(references, [lock.reference])) {
    errors.push(
      "[comparison/absent-comparator] missing or substituted reference implementation or artifacts",
    );
  }
  if (!Array.isArray(cellProofs) || cellProofs.length !== lock.requiredCells.size) {
    errors.push("[comparison/incomplete-proof] missing required cell proofs");
  } else {
    const remaining = new Set(lock.requiredCells);
    for (const proof of cellProofs) {
      if (!isRecord(proof)) {
        errors.push("[comparison/incomplete-proof] invalid cell");
        continue;
      }
      const cell = stringField(proof, "cell", "cell proof", errors);
      if (
        !cell ||
        !remaining.delete(cell) ||
        !isDeepStrictEqual(proof, { cell, coverage: "observed", platform: lock.platform })
      ) {
        errors.push("[comparison/uncovered-proof] incomplete-proof or invalid cell artifacts");
      }
    }
  }
  const visual = recordField(input, "visualReview", "candidate", errors);
  if (visual) {
    validateVisualReview(visual, lock, head, lock.reference.version, errors);
  }
  if (!isDeepStrictEqual(input["review"], { state: "reviewed", blockingFindings: 0 })) {
    errors.push("[comparison/unreviewed-state] unreviewed or blocking findings");
  }
  return errors;
}

function mutationPath(mutation: Record<string, unknown>): string[] | undefined {
  const { path } = mutation;
  if (!Array.isArray(path) || path.length === 0) {
    return undefined;
  }
  const parts: string[] = [];
  for (const part of path) {
    if (typeof part !== "string" || part === "") {
      return undefined;
    }
    parts.push(part);
  }
  return parts;
}

function parentAt(
  root: Record<string, unknown>,
  path: string[],
): Record<string, unknown> | unknown[] | undefined {
  let current: unknown = root;
  for (const part of path.slice(0, -1)) {
    if (Array.isArray(current)) {
      const index = Number(part);
      if (!Number.isInteger(index) || index < 0 || index >= current.length) {
        return undefined;
      }
      current = current[index];
    } else if (isRecord(current)) {
      if (!Object.hasOwn(current, part)) {
        return undefined;
      }
      current = current[part];
    } else {
      return undefined;
    }
  }
  return isRecord(current) || Array.isArray(current) ? current : undefined;
}

function materializeCandidateFixture(positive: unknown, mutation: unknown): unknown {
  const materialized: unknown = structuredClone(positive);
  if (!isRecord(materialized) || !isRecord(mutation)) {
    return undefined;
  }
  const { op } = mutation;
  if (op === "set" || op === "delete") {
    const path = mutationPath(mutation);
    if (path === undefined) {
      return undefined;
    }
    const parent = parentAt(materialized, path);
    const leaf = path.at(-1);
    if (parent === undefined || leaf === undefined) {
      return undefined;
    }
    if (Array.isArray(parent)) {
      const index = Number(leaf);
      if (!Number.isInteger(index) || index < 0 || index >= parent.length) {
        return undefined;
      }
      if (op === "set") {
        parent[index] = structuredClone(mutation["value"]);
      } else {
        parent.splice(index, 1);
      }
      return materialized;
    }
    if (!isRecord(parent)) {
      return undefined;
    }
    if (op === "set") {
      parent[leaf] = structuredClone(mutation["value"]);
    } else {
      Reflect.deleteProperty(parent, leaf);
    }
    return materialized;
  }
  return undefined;
}

function validateCandidateGateFixtures(input: unknown, lock: ComparisonLock): string[] {
  const errors: string[] = [];
  if (!isRecord(input)) {
    return ["[comparison/malformed-record] candidate gate fixtures: expected an object"];
  }
  exactField(input, "schema", "qntx-ui-candidate-gate-fixtures/v2", "candidate fixtures", errors);
  exactField(input, "date", "2026-12-25", "candidate fixtures", errors);
  const trustedHead = stringField(input, "trustedHead", "candidate fixtures", errors);
  if (trustedHead === undefined || !COMMIT_SHA.test(trustedHead)) {
    errors.push("candidate fixtures: trustedHead must be a full lowercase commit SHA");
    return errors;
  }
  const { positive } = input;
  const positiveErrors = validateCandidateProof(positive, lock, trustedHead);
  for (const error of positiveErrors) {
    errors.push(`positive fixture: ${error}`);
  }
  const { negatives } = input;
  if (!isRecord(negatives)) {
    errors.push("candidate fixtures: missing negatives");
    return errors;
  }
  for (const [name, pattern] of NEGATIVE_FIXTURE_CASES) {
    const mutation = negatives[name];
    if (mutation === undefined) {
      errors.push(`candidate fixtures: missing negative ${name}`);
      continue;
    }
    const candidate = materializeCandidateFixture(positive, mutation);
    if (candidate === undefined) {
      errors.push(`candidate fixtures: invalid mutation ${name}`);
      continue;
    }
    const failures = validateCandidateProof(candidate, lock, trustedHead);
    if (failures.length === 0) {
      errors.push(`candidate fixtures: negative ${name} passed`);
    } else if (!pattern.test(failures.join("\n"))) {
      errors.push(`candidate fixtures: negative ${name} failed without the expected reason`);
    }
  }
  return errors;
}

function readJsonAt(
  absolute: string,
  label: string,
): { readonly value?: unknown; readonly errors: string[] } {
  let text: string;
  try {
    text = readFileSync(absolute, "utf8");
  } catch {
    return { errors: [`[comparison/missing-file] ${label}`] };
  }
  try {
    const value: unknown = JSON.parse(text);
    return { value, errors: [] };
  } catch {
    return { errors: [`[comparison/malformed-json] ${label}`] };
  }
}

function readJsonFile(
  root: string,
  relativePath: string,
): { readonly value?: unknown; readonly errors: string[] } {
  return readJsonAt(join(root, relativePath), relativePath);
}

function checkCommitExists(root: string, study: unknown): string[] {
  if (!isRecord(study) || !isRecord(study["subject"])) {
    return [];
  }
  const { head } = study["subject"];
  if (typeof head !== "string" || !COMMIT_SHA.test(head)) {
    return [];
  }
  try {
    execFileSync("git", ["cat-file", "-e", `${head}^{commit}`], {
      cwd: root,
      stdio: "ignore",
    });
    return [];
  } catch {
    return [`[comparison/unreadable-git] baseline commit ${head} is not readable`];
  }
}

function candidateArtifactTracked(root: string, artifactPath: string): boolean | undefined {
  const absolute = resolve(root, artifactPath);
  const inside = relative(root, absolute);
  if (inside === ".." || inside.startsWith("../") || isAbsolute(inside)) {
    return false;
  }
  try {
    const listing = execFileSync("git", ["--literal-pathspecs", "ls-files", "-z", "--", inside], {
      cwd: root,
      encoding: "utf8",
    });
    return listing.split("\0").includes(inside);
  } catch {
    return undefined;
  }
}

export function checkCandidateArtifact(
  root: string,
  artifactPath: string,
  trustedHead: string,
): string[] {
  if (!COMMIT_SHA.test(trustedHead)) {
    return ["[comparison/merge-ref] trusted head must be a full commit SHA, not a merge ref"];
  }
  try {
    execFileSync("git", ["cat-file", "-e", `${trustedHead}^{commit}`], {
      cwd: root,
      stdio: "ignore",
    });
  } catch {
    return [`[comparison/unreadable-git] trusted head ${trustedHead} is not readable`];
  }
  let currentHead: string;
  try {
    currentHead = execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: root,
      encoding: "utf8",
    }).trim();
  } catch {
    return ["[comparison/unreadable-git] current checkout head is not readable"];
  }
  if (currentHead !== trustedHead) {
    return [
      `[comparison/stale-head] trusted head ${trustedHead} is not the current checkout head ${currentHead}`,
    ];
  }
  let absolute: string;
  try {
    absolute = realpathSync(resolve(root, artifactPath));
  } catch {
    return ["[comparison/missing-file] candidate artifact is unreadable"];
  }
  const tracked = candidateArtifactTracked(root, absolute);
  if (tracked === undefined) {
    return ["[comparison/unreadable-git] cannot establish candidate tracking"];
  }
  if (tracked) {
    return ["[comparison/tracked-candidate] candidate artifact must be untracked"];
  }
  const artifact = readCandidate(absolute);
  if (artifact.errors.length > 0) {
    return artifact.errors;
  }
  const component = isRecord(artifact.value) ? artifact.value["component"] : undefined;
  const item = componentInventory.find(
    (row) => row.name === component && row.classification === "control",
  );
  if (!item) {
    return ["[comparison/component] unknown component"];
  }
  const path = `evidence/comparisons/${slug(item.name)}-baseline.json`;
  if (
    gitOutput(root, [
      "diff",
      "--name-only",
      trustedHead,
      "--",
      "tools/component-inventory.ts",
      "tools/component-registry.ts",
      "tools/comparator-ledger.ts",
    ]) !== ""
  ) {
    return ["[comparison/unreadable-git] inventory or ledger differs from trusted head"];
  }
  const raw = gitOutput(root, ["show", `${trustedHead}:${path}`]);
  if (!raw) {
    return ["[comparison/missing-lock] no tracked comparison lock for component"];
  }
  let study: unknown;
  try {
    study = JSON.parse(raw);
  } catch {
    return ["[comparison/malformed-json] invalid comparison lock"];
  }
  const errors: string[] = [];
  const lock = parseStudy(study, errors);
  if (!lock || errors.length > 0) {
    return ["[comparison/malformed-lock] invalid tracked study", ...errors];
  }
  return validateCandidateProof(artifact.value, lock, trustedHead);
}

// Three 375 × 812 RGBA captures with base64 overhead and a bounded trace budget.
const proofByteLimit = 8 * 1024 * 1024;

function readCandidate(path: string): { value?: unknown; errors: string[] } {
  let bytes: Buffer;
  try {
    const fd = openSync(path, constants.O_NONBLOCK);
    try {
      const stat = fstatSync(fd);
      if (!stat.isFile() || stat.size > proofByteLimit) {
        return { errors: ["[comparison/size] expected a regular proof file up to 8 MiB"] };
      }
      bytes = Buffer.alloc(stat.size);
      if (readSync(fd, bytes) !== stat.size || fstatSync(fd).size !== stat.size) {
        return { errors: ["[comparison/incomplete-proof] candidate changed during read"] };
      }
    } finally {
      closeSync(fd);
    }
  } catch {
    return { errors: ["[comparison/missing-file] unreadable candidate"] };
  }
  try {
    const value: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    return { value, errors: [] };
  } catch {
    return { errors: ["[comparison/malformed-json] invalid candidate JSON"] };
  }
}

function gitOutput(root: string, args: string[]): string | undefined {
  try {
    return execFileSync("git", args, {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
  } catch {
    return undefined;
  }
}

function implementationMatchesPin(
  root: string,
  subject: string,
  head: string,
): boolean | undefined {
  const diff = gitOutput(root, [
    "diff",
    "--name-only",
    `${subject}..${head}`,
    "--",
    "packages/ui/src",
  ]);
  if (diff === undefined) {
    return undefined;
  }
  return diff === "";
}

export function checkEvidenceHeads(root: string, study: unknown): string[] {
  const errors: string[] = [];
  if (!isRecord(study) || !isRecord(study["subject"])) {
    return errors;
  }
  const subject = study["subject"]["head"];
  if (typeof subject !== "string" || !COMMIT_SHA.test(subject)) {
    return errors;
  }
  const rows = study["evidence"];
  if (!Array.isArray(rows)) {
    return errors;
  }
  for (const row of rows) {
    if (!isRecord(row)) {
      continue;
    }
    const { head } = row;
    if (typeof head !== "string" || !COMMIT_SHA.test(head)) {
      continue;
    }
    if (gitOutput(root, ["cat-file", "-e", `${head}^{commit}`]) === undefined) {
      errors.push(`[comparison/unrelated-evidence] evidence head ${head} is not a readable commit`);
      continue;
    }
    const matches = implementationMatchesPin(root, subject, head);
    if (matches === undefined) {
      errors.push(`[comparison/unreadable-git] evidence head ${head} is not comparable`);
    } else if (!matches) {
      errors.push(
        `[comparison/unrelated-evidence] evidence at ${head} does not observe the pinned implementation`,
      );
    }
  }
  return errors;
}

export function checkObservationsBinding(root: string, study: unknown): string[] {
  const errors: string[] = [];
  if (!isRecord(study)) {
    return errors;
  }
  const path = "evidence/comparisons/button-observations.json";
  const loaded = readJsonAt(join(root, path), path);
  if (loaded.errors.length > 0) {
    return [`[comparison/missing-observations] baseline observations are missing: ${path}`];
  }
  const observations = loaded.value;
  if (!isRecord(observations)) {
    return ["[comparison/malformed-observations] baseline observations are not an object"];
  }
  if (observations["schema"] !== "qntx-ui-button-observations/v1") {
    errors.push("[comparison/malformed-observations] unknown observations schema");
  }
  if (observations["scenario"] !== "slow-validation-dialog") {
    errors.push("[comparison/mismatch-scenario] observations do not run the locked task scenario");
  }

  const subject = isRecord(study["subject"]) ? study["subject"]["head"] : undefined;
  const captured = observations["capturedHead"];
  if (typeof captured !== "string" || !COMMIT_SHA.test(captured)) {
    errors.push(
      "[comparison/unrelated-evidence] observations capturedHead must be a full commit SHA",
    );
  } else if (subject !== captured || observations["component"] !== study["component"]) {
    errors.push("[comparison/unrelated-evidence] capture must name the pinned subject");
  }

  const task = isRecord(study["task"]) ? study["task"] : undefined;
  const settings = isRecord(observations["settings"]) ? observations["settings"] : undefined;
  if (!settings) {
    errors.push("[comparison/malformed-observations] missing task settings");
  } else if (task) {
    for (const field of ["viewport", "locale", "motion", "saveLabel", "cancelLabel"] as const) {
      if (settings[field] !== task[field]) {
        errors.push(
          `[comparison/mismatch-scenario] observed ${field} does not match the locked task`,
        );
      }
    }
    const service = isRecord(task["service"]) ? task["service"] : undefined;
    if (service !== undefined && settings["latencyMs"] !== service["latencyMs"]) {
      errors.push("[comparison/mismatch-scenario] observed latency does not match the locked task");
    }
  }

  const observedMetrics = isRecord(observations["metrics"]) ? observations["metrics"] : undefined;
  if (observedMetrics === undefined) {
    errors.push("[comparison/malformed-observations] observations carry no metrics");
  } else {
    const behavior = study["currentBehavior"];
    if (Array.isArray(behavior)) {
      for (const [index, row] of behavior.entries()) {
        if (!isRecord(row) || !isRecord(row["metrics"])) {
          continue;
        }
        for (const [key, value] of Object.entries(row["metrics"])) {
          if (observedMetrics[key] !== value) {
            errors.push(
              `[comparison/derived-conclusion] currentBehavior[${index}] metric ${key} does not match the recorded observations`,
            );
          }
        }
      }
    }
  }
  return errors;
}

export function checkComparison(root: string): string[] {
  const errors = validateComparatorLedger(COMPARATOR_LEDGER);
  const study = readJsonFile(root, BASELINE_RELATIVE_PATH);
  errors.push(...study.errors);
  const lock = parseStudy(study.value, errors);
  if (study.value !== undefined) {
    errors.push(
      ...checkEvidenceReferences(root, study.value),
      ...checkCommitExists(root, study.value),
      ...checkEvidenceHeads(root, study.value),
      ...checkObservationsBinding(root, study.value),
    );
  }
  const fixtures = readJsonFile(root, CANDIDATE_FIXTURES_RELATIVE_PATH);
  errors.push(...fixtures.errors);
  if (fixtures.value !== undefined && lock) {
    errors.push(...validateCandidateGateFixtures(fixtures.value, lock));
  }
  return errors;
}

if (import.meta.main) {
  const root = join(import.meta.dirname, "..");
  const args = process.argv.slice(2);
  let errors: string[];
  if (args.length === 0) {
    errors = checkComparison(root);
  } else if (
    args.length === 4 &&
    args[0] === "--candidate" &&
    args[2] === "--trusted-head" &&
    args[1] !== undefined &&
    args[3] !== undefined
  ) {
    errors = checkCandidateArtifact(root, args[1], args[3]);
  } else {
    errors = ["[comparison/usage] use --candidate <untracked-artifact> --trusted-head <full-sha>"];
  }
  for (const error of errors) {
    console.error(error);
  }
  if (errors.length > 0) {
    process.exit(1);
  }
  console.log(`Comparison evidence passed for ${COMPARATOR_LEDGER.length} comparator entries`);
}
