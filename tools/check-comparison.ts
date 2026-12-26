import { execFileSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";

import { COMPARATOR_LEDGER, COMPARATOR_LEDGER_DATE } from "./comparator-ledger";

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
export const NEGATIVE_FIXTURE_CASES: ReadonlyArray<readonly [string, RegExp]> = [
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
  ["directory-artifact", /not a nonempty file/],
  ["unblinded-visual-review", /unblinded/],
  ["unswapped-visual-review", /unswapped/],
  ["visual-review-no-comparisons", /no comparison records/],
  ["visual-review-wrong-head", /stale-head/],
  ["missing-independent-repeat", /independent-repeat/],
  ["repeat-no-runs", /no raw runs/],
  ["self-declared-lock", /self-declared-lock/],
  ["unreviewed-state", /unreviewed/],
];
const CRITERION_KINDS = new Set([
  "candidate-margin-lower",
  "candidate-equals",
  "candidate-at-least",
  "candidate-not-above-reference",
]);
const RUN_ORDERS = new Set(["candidate-first", "reference-first"]);
const COMMIT_SHA = /^[0-9a-f]{40}$/;
const REQUIRED_BASELINE_CELLS = [
  "pending-focus",
  "keyboard",
  "target-size",
  "cancellation",
  "announcements",
];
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

type LockedCriterion = {
  readonly id: string;
  readonly cell: string;
  readonly metric: string;
  readonly kind: string;
  readonly margin: number | undefined;
  readonly value: unknown;
  readonly tolerance: number | undefined;
  readonly comparator: string | undefined;
  readonly predeclaredWin: boolean;
};

type ComparisonLock = {
  readonly platform: string;
  readonly primaryMetric: string;
  readonly meaningfulMargin: number;
  readonly repeatCount: number;
  readonly taskId: string;
  readonly task: Record<string, unknown>;
  readonly requiredCells: ReadonlySet<string>;
  readonly criteria: ReadonlyArray<LockedCriterion>;
};

const BEHAVIOR_METRIC_RULES: Readonly<Record<string, Record<string, "boolean" | "number">>> = {
  "pending-focus": {
    pendingDisabled: "boolean",
    focusLostDuringPending: "boolean",
    recoveryActions: "number",
    repeatedActivations: "number",
  },
  keyboard: { wrongActivations: "number", lostInputCount: "number" },
  "target-size": { saveTargetWidthPx: "number", saveTargetHeightPx: "number" },
  cancellation: { dragOutsideActivations: "number" },
  announcements: {
    usefulAnnouncementCount: "number",
    nameContinuity: "boolean",
  },
  "long-text": { labelFullyVisible: "boolean", adjacentMovementPx: "number" },
  "press-feedback": { pressFeedbackDistinct: "boolean" },
};

function behaviorAdverse(cell: string, metrics: Record<string, unknown>): boolean {
  const number = (key: string): number => (typeof metrics[key] === "number" ? metrics[key] : 0);
  switch (cell) {
    case "pending-focus":
      return (
        metrics["pendingDisabled"] === true ||
        metrics["focusLostDuringPending"] === true ||
        number("recoveryActions") > 0 ||
        number("repeatedActivations") > 0
      );
    case "keyboard":
      return number("wrongActivations") > 0 || number("lostInputCount") > 0;
    case "target-size":
      return number("saveTargetWidthPx") < 24 || number("saveTargetHeightPx") < 24;
    case "cancellation":
      return number("dragOutsideActivations") > 0;
    case "announcements":
      return number("usefulAnnouncementCount") === 0 || metrics["nameContinuity"] === false;
    case "long-text":
      return metrics["labelFullyVisible"] === false || number("adjacentMovementPx") > 0;
    case "press-feedback":
      return metrics["pressFeedbackDistinct"] === false;
    default:
      return false;
  }
}

const COMPARATIVE_KINDS = new Set(["candidate-margin-lower", "candidate-not-above-reference"]);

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
    const id = stringField(value, "id", row, errors) ?? `#${index}`;
    if (ids.has(id)) {
      errors.push(`${row}: duplicate criterion ${id}`);
    }
    ids.add(id);
    const cell = stringField(value, "cell", row, errors) ?? "";
    const metric = stringField(value, "metric", row, errors) ?? "";
    if (metric !== "" && metrics.has(metric)) {
      errors.push(`${row}: duplicate locked metric ${metric}`);
    }
    metrics.add(metric);
    const kind = stringField(value, "kind", row, errors) ?? "unknown";
    if (!CRITERION_KINDS.has(kind)) {
      errors.push(`${row}: unknown criterion kind ${kind}`);
    }
    const margin = numericValue(value["margin"]);
    const tolerance = numericValue(value["tolerance"]);
    const criterionValue = value["value"];
    if (kind === "candidate-margin-lower" && (margin === undefined || margin <= 0)) {
      errors.push(`${row}: margin must be a positive finite number`);
    }
    if (kind === "candidate-not-above-reference" && (tolerance === undefined || tolerance < 0)) {
      errors.push(`${row}: tolerance must be a nonnegative finite number`);
    }
    if (
      kind === "candidate-at-least" &&
      (typeof criterionValue !== "number" || !Number.isFinite(criterionValue))
    ) {
      errors.push(`${row}: candidate-at-least value must be a finite numeric floor`);
    }
    if (kind === "candidate-equals") {
      if (typeof criterionValue !== "number" && typeof criterionValue !== "boolean") {
        errors.push(`${row}: candidate-equals value must be a number or boolean`);
      }
      if (typeof criterionValue === "number" && !Number.isFinite(criterionValue)) {
        errors.push(`${row}: candidate-equals value must be finite`);
      }
    }
    const comparator =
      typeof value["comparator"] === "string" && value["comparator"].trim() !== ""
        ? value["comparator"]
        : undefined;
    if (COMPARATIVE_KINDS.has(kind) && comparator === undefined) {
      errors.push(`${row}: comparative criterion must bind a preselected comparator`);
    }
    if (!COMPARATIVE_KINDS.has(kind) && comparator !== undefined) {
      errors.push(`${row}: absolute criterion cannot bind a comparator`);
    }
    criteria.push({
      id,
      cell,
      metric,
      kind,
      margin,
      value: criterionValue,
      tolerance,
      comparator,
      predeclaredWin: value["predeclaredWin"] === true,
    });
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
  const taskId = typeof task["id"] === "string" ? task["id"] : "";
  const platform = stringField(lock, "platform", "baseline.lock", errors) ?? "";
  const primaryMetric = stringField(lock, "primaryMetric", "baseline.lock", errors) ?? "";
  const margin = lock["meaningfulMargin"];
  const meaningfulMargin = typeof margin === "number" && margin > 0 ? margin : 0;
  if (meaningfulMargin === 0) {
    errors.push("baseline.lock: meaningfulMargin must be a positive number");
  }
  const repeatCount = typeof task["repeatCount"] === "number" ? task["repeatCount"] : 0;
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
    primaryMetric,
    meaningfulMargin,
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
  if (!isRecord(input)) {
    return ["[comparison/schema] Button baseline study: expected an object"];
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
  for (const cell of REQUIRED_BASELINE_CELLS) {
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
        errors.push(`${prefix}: unsupported evidence for ${id}/${cell}`);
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
      if (value["outcome"] === "loss") {
        stringField(value, "loss", prefix, errors);
      } else if (value["loss"] !== undefined) {
        errors.push(`${prefix}: loss text requires outcome loss`);
      }
      const rule = cell === undefined ? undefined : BEHAVIOR_METRIC_RULES[cell];
      if (rule !== undefined && cell !== undefined) {
        const { metrics } = value;
        if (isRecord(metrics)) {
          for (const [key, type] of Object.entries(rule)) {
            if (typeof metrics[key] !== type) {
              errors.push(`${prefix}: metric ${key} must be a ${type}`);
            }
          }
          if (behaviorAdverse(cell, metrics) && value["outcome"] !== "loss") {
            errors.push(
              `${prefix}: adverse observations derive a loss, not outcome ${String(value["outcome"])}`,
            );
          }
        } else {
          errors.push(`${prefix}: behavior must carry raw observation metrics`);
        }
      }
    }
    for (const cell of REQUIRED_BASELINE_CELLS) {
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
    if (lock.taskId === "" || lock.repeatCount === 0) {
      errors.push(
        "baseline.lock: locked task id and repeatCount must come from the predeclared task",
      );
    }
    const ledgerById = new Map(COMPARATOR_LEDGER.map((entry) => [entry.id, entry]));
    for (const criterion of lock.criteria) {
      if (criterion.comparator === undefined) {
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
  return errors;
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

export type CandidateValidationOptions = {
  readonly trustedHead: string;
  readonly root: string;
};

function numericValue(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function compareLockedExecution(
  lock: ComparisonLock,
  execution: Record<string, unknown>,
  errors: string[],
): void {
  const { task } = lock;
  const comparisons: ReadonlyArray<readonly [unknown, unknown, string]> = [
    [lock.taskId, execution["scenario"], "scenario"],
    [lock.platform, execution["platform"], "platform"],
    [task["viewport"], execution["viewport"], "viewport"],
    [task["locale"], execution["locale"], "locale"],
    [task["motion"], execution["motion"], "motion"],
  ];
  for (const [locked, observed, name] of comparisons) {
    if (locked === undefined || locked !== observed) {
      errors.push(`[comparison/mismatch-${name}] observed ${name} does not match the locked task`);
    }
  }
  const lockedService = task["service"];
  const observedService = execution["service"];
  if (!isRecord(lockedService) || !isRecord(observedService)) {
    errors.push("[comparison/mismatch-scenario] observed service does not match the locked task");
    return;
  }
  for (const field of ["latencyMs", "firstResult", "retryResult"]) {
    if (lockedService[field] !== observedService[field]) {
      errors.push(
        `[comparison/mismatch-scenario] observed service ${field} does not match the lock`,
      );
    }
  }
}

function lockBaselinePath(component: string): string {
  return `evidence/comparisons/${component.toLowerCase()}-baseline.json`;
}

function loadComparisonLock(
  root: string,
  component: string,
  errors: string[],
): ComparisonLock | undefined {
  const lockErrors: string[] = [];
  const path = lockBaselinePath(component);
  const loaded = readJsonAt(join(root, path), path);
  if (loaded.errors.length > 0) {
    errors.push(
      `[comparison/missing-lock] no readable trusted baseline lock for ${component} at ${path}`,
    );
    return undefined;
  }
  const study = loaded.value;
  const lock = parseComparisonLock(study, lockErrors);
  if (lockErrors.length > 0 || lock === undefined || lock.criteria.length === 0) {
    errors.push(`[comparison/malformed-lock] trusted baseline lock is incomplete: ${path}`);
    return undefined;
  }
  return lock;
}

function validateRunMetrics(
  run: Record<string, unknown>,
  criteria: ReadonlyArray<LockedCriterion>,
  prefix: string,
  errors: string[],
): void {
  const candidateSide = run["candidate"];
  const referenceSide = run["reference"];
  if (!isRecord(candidateSide) || !isRecord(referenceSide)) {
    errors.push(`${prefix}: missing candidate or reference raw observations`);
    return;
  }
  for (const criterion of criteria) {
    const candidateMetric = candidateSide[criterion.metric];
    const referenceMetric = referenceSide[criterion.metric];
    if (candidateMetric === undefined || referenceMetric === undefined) {
      errors.push(
        `[comparison/incomplete-proof] ${prefix} is missing locked metric ${criterion.metric}`,
      );
      continue;
    }
    const booleanMetric = typeof criterion.value === "boolean";
    if (booleanMetric) {
      if (typeof candidateMetric !== "boolean" || typeof referenceMetric !== "boolean") {
        errors.push(`${prefix}: ${criterion.metric} must be boolean on both sides`);
        continue;
      }
    } else if (
      numericValue(candidateMetric) === undefined ||
      numericValue(referenceMetric) === undefined
    ) {
      errors.push(`${prefix}: ${criterion.metric} must be a finite number on both sides`);
      continue;
    }
    if (criterion.kind === "candidate-equals") {
      if (candidateMetric !== criterion.value) {
        errors.push(`[comparison/blocker] ${criterion.id} fails in ${prefix}`);
      }
      continue;
    }
    const candidateNumber = numericValue(candidateMetric) ?? 0;
    const referenceNumber = numericValue(referenceMetric) ?? 0;
    if (criterion.kind === "candidate-at-least") {
      const floor = numericValue(criterion.value);
      if (floor !== undefined && candidateNumber < floor) {
        errors.push(`[comparison/blocker] ${criterion.id} fails in ${prefix}`);
      }
    } else if (criterion.kind === "candidate-not-above-reference") {
      const tolerance = criterion.tolerance ?? 0;
      if (candidateNumber > referenceNumber + tolerance) {
        errors.push(`[comparison/regression] ${criterion.id} regresses in ${prefix}`);
      }
    } else if (criterion.kind === "candidate-margin-lower") {
      const margin = criterion.margin ?? 0;
      if (candidateNumber > referenceNumber - margin) {
        errors.push(
          `[comparison/tie] ${criterion.id} has no predeclared meaningful win in ${prefix}`,
        );
      }
    }
  }
}

function validateRunList(
  runs: unknown,
  lock: ComparisonLock,
  repeatCount: number,
  prefix: string,
  errors: string[],
): void {
  if (!Array.isArray(runs)) {
    errors.push(`[comparison/incomplete-proof] missing raw paired runs in ${prefix}`);
    return;
  }
  if (repeatCount > 0 && runs.length !== repeatCount) {
    errors.push(
      `[comparison/incomplete-proof] raw run count in ${prefix} does not match the locked repeat count`,
    );
  }
  const repeats = new Set<number>();
  const orders = new Set<string>();
  for (const [runIndex, runValue] of runs.entries()) {
    const row = `${prefix}[${runIndex}]`;
    if (!isRecord(runValue)) {
      errors.push(`${row}: expected an object`);
      continue;
    }
    if (typeof runValue["repeat"] === "number" && Number.isInteger(runValue["repeat"])) {
      repeats.add(runValue["repeat"]);
    } else {
      errors.push(`${row}: repeat must be an integer`);
    }
    const { order } = runValue;
    if (typeof order !== "string" || !RUN_ORDERS.has(order)) {
      errors.push(`${row}: unknown order`);
    } else {
      orders.add(order);
    }
    stringArrayField(runValue, "artifacts", row, errors);
    validateRunMetrics(runValue, lock.criteria, row, errors);
  }
  for (const order of RUN_ORDERS) {
    if (!orders.has(order)) {
      errors.push(
        `[comparison/unswapped-visual-review] raw runs in ${prefix} do not reverse implementation order`,
      );
    }
  }
  if (repeatCount > 0 && repeats.size !== repeatCount) {
    errors.push(
      `[comparison/incomplete-proof] repeat numbers in ${prefix} are missing or duplicated`,
    );
  }
}

function validateCandidateArtifactPaths(
  candidate: Record<string, unknown>,
  root: string,
  errors: string[],
): void {
  const checkRows = (rows: unknown, field: string): void => {
    if (!Array.isArray(rows)) {
      return;
    }
    for (const [rowIndex, row] of rows.entries()) {
      if (!isRecord(row) || !Array.isArray(row["artifacts"])) {
        continue;
      }
      for (const [artifactIndex, artifact] of row["artifacts"].entries()) {
        if (typeof artifact === "string") {
          checkEvidenceReference(
            root,
            artifact,
            `candidate.${field}[${rowIndex}].artifacts[${artifactIndex}]`,
            errors,
          );
        }
      }
    }
  };
  checkRows(candidate["references"], "references");
  checkRows(candidate["cellProofs"], "cellProofs");
  checkRows(candidate["runs"], "runs");
  const { visualReview } = candidate;
  if (isRecord(visualReview)) {
    checkRows(visualReview["comparisons"], "visualReview.comparisons");
  }
  const repeat = candidate["independentRepeat"];
  if (isRecord(repeat)) {
    checkRows(repeat["runs"], "independentRepeat.runs");
    if (Array.isArray(repeat["artifacts"])) {
      for (const [index, artifact] of repeat["artifacts"].entries()) {
        if (typeof artifact === "string") {
          checkEvidenceReference(
            root,
            artifact,
            `candidate.independentRepeat.artifacts[${index}]`,
            errors,
          );
        }
      }
    }
  }
}

export function validateCandidateProof(
  input: unknown,
  options: CandidateValidationOptions,
): string[] {
  const errors: string[] = [];
  if (!isRecord(input)) {
    return ["[comparison/malformed-record] candidate proof: expected an object"];
  }
  if (!COMMIT_SHA.test(options.trustedHead)) {
    errors.push("[comparison/merge-ref] trusted head must be a full commit SHA, not a ref");
  }
  if (input["outcome"] !== undefined || input["verdict"] !== undefined) {
    errors.push(
      "[comparison/self-reported-verdict] candidate verdict must be derived, not declared",
    );
  }
  exactField(input, "schema", "qntx-ui-comparison-proof/v2", "candidate", errors);
  if (input["task"] !== undefined || input["criteria"] !== undefined) {
    errors.push(
      "[comparison/self-declared-lock] task and criteria come from the trusted baseline lock, not the artifact",
    );
  }
  const component = stringField(input, "component", "candidate", errors);
  const lock =
    component === undefined ? undefined : loadComparisonLock(options.root, component, errors);

  const subject = recordField(input, "subject", "candidate", errors);
  let subjectHead: string | undefined;
  if (subject !== undefined) {
    const head = stringField(subject, "head", "candidate.subject", errors);
    if (head !== undefined) {
      if (head.startsWith("refs/")) {
        errors.push(
          "[comparison/merge-ref] subject head must be the trusted head SHA, not a merge ref",
        );
      } else if (COMMIT_SHA.test(head)) {
        subjectHead = head;
        if (COMMIT_SHA.test(options.trustedHead) && head !== options.trustedHead) {
          errors.push("[comparison/stale-head] subject head does not match the trusted PR head");
        }
      } else {
        errors.push("candidate.subject: head must be a full lowercase commit SHA");
      }
    }
    stringField(subject, "implementation", "candidate.subject", errors);
  }

  const execution = recordField(input, "execution", "candidate", errors);
  if (execution !== undefined) {
    for (const field of ["scenario", "platform", "viewport", "locale", "motion"]) {
      stringField(execution, field, "candidate.execution", errors);
    }
    const service = recordField(execution, "service", "candidate.execution", errors);
    if (service !== undefined) {
      positiveIntegerField(service, "latencyMs", "candidate.execution.service", errors);
      stringField(service, "firstResult", "candidate.execution.service", errors);
      stringField(service, "retryResult", "candidate.execution.service", errors);
    }
    if (lock !== undefined) {
      compareLockedExecution(lock, execution, errors);
    }
  }

  const lockedComparators = new Set<string>();
  if (lock !== undefined) {
    for (const criterion of lock.criteria) {
      if (criterion.comparator !== undefined) {
        lockedComparators.add(criterion.comparator);
      }
    }
  }
  const { references } = input;
  if (!Array.isArray(references) || references.length === 0) {
    errors.push("[comparison/absent-comparator] candidate proof has no reference implementation");
  } else {
    const seen = new Set<string>();
    for (const [index, value] of references.entries()) {
      const prefix = `candidate.references[${index}]`;
      if (!isRecord(value)) {
        errors.push(`${prefix}: expected an object`);
        continue;
      }
      const id = stringField(value, "comparator", prefix, errors);
      const ledger = COMPARATOR_LEDGER.find((entry) => entry.id === id);
      if (id !== undefined) {
        if (ledger === undefined) {
          errors.push(`[comparison/absent-comparator] unknown comparator ${id}`);
        } else {
          if (!lockedComparators.has(id)) {
            errors.push(
              `[comparison/absent-comparator] ${id} is not the preselected locked comparator`,
            );
          }
          if (ledger.access !== "runnable") {
            errors.push(`[comparison/absent-comparator] ${id} is ${ledger.access}, not runnable`);
          }
        }
        seen.add(id);
      }
      const version = stringField(value, "version", prefix, errors);
      if (ledger !== undefined && version !== undefined && version !== ledger.version) {
        errors.push(`${prefix}: version must be pinned to ${ledger.version}`);
      }
      stringField(value, "implementation", prefix, errors);
      const artifacts = stringArrayField(value, "artifacts", prefix, errors);
      if (artifacts.length === 0) {
        errors.push(`${prefix}: reference implementation needs observation artifacts`);
      }
    }
    for (const locked of lockedComparators) {
      if (!seen.has(locked)) {
        errors.push(
          `[comparison/absent-comparator] locked comparator ${locked} was not run as a reference`,
        );
      }
    }
  }

  const { cellProofs } = input;
  const proofCells = new Set<string>();
  if (!Array.isArray(cellProofs) || cellProofs.length === 0) {
    errors.push("[comparison/incomplete-proof] missing cell proof list");
  } else {
    for (const [index, value] of cellProofs.entries()) {
      const prefix = `candidate.cellProofs[${index}]`;
      if (!isRecord(value)) {
        errors.push(`${prefix}: expected an object`);
        continue;
      }
      const cell = stringField(value, "cell", prefix, errors);
      if (cell !== undefined) {
        if (proofCells.has(cell)) {
          errors.push(`${prefix}: duplicate proof cell ${cell}`);
        }
        proofCells.add(cell);
      }
      const coverage = stringField(value, "coverage", prefix, errors);
      if (coverage === "uncovered") {
        errors.push(`[comparison/uncovered-proof] ${cell ?? index} is uncovered`);
      } else if (coverage !== undefined && coverage !== "observed") {
        errors.push(`[comparison/incomplete-proof] ${cell ?? index} proof is not observed`);
      }
      if (lock !== undefined && value["platform"] !== lock.platform) {
        errors.push(`[comparison/mismatch-platform] proof platform does not match the lock`);
      }
      const artifacts = stringArrayField(value, "artifacts", prefix, errors);
      if (artifacts.length === 0) {
        errors.push(`[comparison/incomplete-proof] ${cell ?? index} proof has no artifacts`);
      }
    }
  }
  if (lock !== undefined) {
    for (const cell of lock.requiredCells) {
      if (!proofCells.has(cell)) {
        errors.push(`[comparison/incomplete-proof] missing proof for locked cell ${cell}`);
      }
    }
  }

  if (lock !== undefined) {
    validateRunList(input["runs"], lock, lock.repeatCount, "candidate.runs", errors);
  }

  const visualReview = recordField(input, "visualReview", "candidate", errors);
  if (visualReview !== undefined) {
    if (visualReview["blinded"] !== true) {
      errors.push("[comparison/unblinded-visual-review] visual review is not blinded");
    }
    if (visualReview["orderSwapped"] !== true) {
      errors.push("[comparison/unswapped-visual-review] visual review order is not swapped");
    }
    if (visualReview["reviewedHead"] !== subjectHead) {
      errors.push(
        "[comparison/stale-head] visual review did not review the trusted candidate head",
      );
    }
    const { comparisons } = visualReview;
    if (!Array.isArray(comparisons) || comparisons.length === 0) {
      errors.push("[comparison/unblinded-visual-review] visual review has no comparison records");
    } else {
      const orders = new Set<string>();
      for (const [index, value] of comparisons.entries()) {
        const prefix = `candidate.visualReview.comparisons[${index}]`;
        if (!isRecord(value)) {
          errors.push(`${prefix}: expected an object`);
          continue;
        }
        const { order } = value;
        if (typeof order !== "string" || !RUN_ORDERS.has(order)) {
          errors.push(`${prefix}: unknown comparison order`);
        } else {
          orders.add(order);
        }
        const artifacts = stringArrayField(value, "artifacts", prefix, errors);
        if (artifacts.length === 0) {
          errors.push(`${prefix}: comparison record has no artifacts`);
        }
      }
      for (const order of RUN_ORDERS) {
        if (!orders.has(order)) {
          errors.push(
            `[comparison/unswapped-visual-review] visual review is missing the ${order} comparison`,
          );
        }
      }
    }
    const labels = new Set(
      stringArrayField(visualReview, "labelsAfterReview", "candidate.visualReview", errors),
    );
    for (const label of ["old", "new", "reference"]) {
      if (!labels.has(label)) {
        errors.push(`candidate.visualReview: missing ${label} label`);
      }
    }
  }

  const { independentRepeat } = input;
  if (isRecord(independentRepeat)) {
    if (
      independentRepeat["performed"] !== true ||
      independentRepeat["result"] !== "reproduced" ||
      independentRepeat["head"] !== subjectHead
    ) {
      errors.push(
        "[comparison/independent-repeat] independent repeat is missing or not reproduced",
      );
    }
    if (!Array.isArray(independentRepeat["runs"]) || independentRepeat["runs"].length === 0) {
      errors.push("[comparison/independent-repeat] independent repeat has no raw runs");
    } else if (lock !== undefined) {
      validateRunList(
        independentRepeat["runs"],
        lock,
        lock.repeatCount,
        "candidate.independentRepeat.runs",
        errors,
      );
    }
    stringArrayField(independentRepeat, "artifacts", "candidate.independentRepeat", errors);
  } else {
    errors.push("[comparison/independent-repeat] missing independent repeat");
  }

  const review = recordField(input, "review", "candidate", errors);
  if (review !== undefined) {
    if (review["state"] !== "reviewed") {
      errors.push("[comparison/unreviewed-state] candidate proof is unreviewed");
    }
    if (review["blockingFindings"] !== 0) {
      errors.push("[comparison/blocker] review has blocking findings");
    }
  }

  validateCandidateArtifactPaths(input, options.root, errors);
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
      current = current[part];
    } else {
      return undefined;
    }
  }
  return current as Record<string, unknown> | unknown[] | undefined;
}

export function materializeCandidateFixture(positive: unknown, mutation: unknown): unknown {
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
  if (op === "set-run-metric") {
    const { side } = mutation;
    const { metric } = mutation;
    const { runs } = materialized;
    if (
      (side !== "candidate" && side !== "reference") ||
      typeof metric !== "string" ||
      !Array.isArray(runs)
    ) {
      return undefined;
    }
    for (const run of runs) {
      if (!isRecord(run) || !isRecord(run[side])) {
        return undefined;
      }
      run[side][metric] = structuredClone(mutation["value"]);
    }
    return materialized;
  }
  if (op === "remove-cell-proof") {
    const { cell } = mutation;
    const rows = materialized["cellProofs"];
    if (typeof cell !== "string" || !Array.isArray(rows)) {
      return undefined;
    }
    materialized["cellProofs"] = rows.filter((row) => !isRecord(row) || row["cell"] !== cell);
    return materialized;
  }
  if (op === "set-cell-proof-coverage") {
    const { cell } = mutation;
    const { coverage } = mutation;
    const rows = materialized["cellProofs"];
    if (typeof cell !== "string" || typeof coverage !== "string" || !Array.isArray(rows)) {
      return undefined;
    }
    let changed = false;
    for (const row of rows) {
      if (isRecord(row) && row["cell"] === cell) {
        row["coverage"] = coverage;
        changed = true;
      }
    }
    return changed ? materialized : undefined;
  }
  return undefined;
}

export function validateCandidateGateFixtures(input: unknown, root: string): string[] {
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
  const positiveErrors = validateCandidateProof(positive, {
    trustedHead,
    root,
  });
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
    const failures = validateCandidateProof(candidate, { trustedHead, root });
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
  if (inside.startsWith("..") || isAbsolute(inside)) {
    return false;
  }
  try {
    const listing = execFileSync("git", ["ls-files", "-z", "--", inside], {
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
  const tracked = candidateArtifactTracked(root, artifactPath);
  if (tracked === undefined) {
    return ["[comparison/unreadable-git] candidate artifact tracking is not readable"];
  }
  if (tracked) {
    return [`[comparison/tracked-candidate] candidate artifact must be untracked: ${artifactPath}`];
  }
  const absolute = resolve(root, artifactPath);
  const artifact = readJsonAt(absolute, `candidate artifact ${artifactPath}`);
  if (artifact.errors.length > 0) {
    return [...artifact.errors];
  }
  return validateCandidateProof(artifact.value, { trustedHead, root });
}

function gitOutput(root: string, args: string[]): string | undefined {
  try {
    return execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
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
  const component = typeof study["component"] === "string" ? study["component"] : "";
  if (component === "") {
    return errors;
  }
  const path = `evidence/comparisons/${component.toLowerCase()}-observations.json`;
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
  } else if (typeof subject === "string" && COMMIT_SHA.test(subject)) {
    if (gitOutput(root, ["cat-file", "-e", `${captured}^{commit}`]) === undefined) {
      errors.push(
        `[comparison/unrelated-evidence] captured head ${captured} is not a readable commit`,
      );
    } else {
      const matches = implementationMatchesPin(root, subject, captured);
      if (matches === undefined) {
        errors.push("[comparison/unreadable-git] captured head is not comparable to the subject");
      } else if (!matches) {
        errors.push(
          "[comparison/unrelated-evidence] observations do not measure the pinned implementation",
        );
      }
    }
  }

  const task = isRecord(study["task"]) ? study["task"] : undefined;
  const settings = isRecord(observations["settings"]) ? observations["settings"] : undefined;
  if (task !== undefined && settings !== undefined) {
    for (const field of ["viewport", "locale", "motion", "saveLabel"] as const) {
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
  if (study.value !== undefined) {
    errors.push(
      ...validateButtonBaselineStudy(study.value),
      ...checkEvidenceReferences(root, study.value),
      ...checkCommitExists(root, study.value),
      ...checkEvidenceHeads(root, study.value),
      ...checkObservationsBinding(root, study.value),
    );
  }
  const fixtures = readJsonFile(root, CANDIDATE_FIXTURES_RELATIVE_PATH);
  errors.push(...fixtures.errors);
  if (fixtures.value !== undefined) {
    errors.push(...validateCandidateGateFixtures(fixtures.value, root));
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
