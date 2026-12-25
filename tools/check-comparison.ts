import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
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
const REQUIRED_NEGATIVE_FIXTURES = [
  "absent-comparator",
  "mismatched-scenario",
  "mismatched-platform",
  "mismatched-viewport",
  "mismatched-locale",
  "mismatched-motion",
  "stale-head",
  "merge-ref-head",
  "regression",
  "tie",
  "incomplete-proof",
  "uncovered-proof",
  "unblinded-visual-review",
  "unswapped-visual-review",
  "missing-independent-repeat",
  "unreviewed-state",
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

export type CoverageOutcome = {
  readonly cell: string;
  readonly coverage: "observed" | "documented" | "uncovered";
  readonly outcome: "win" | "loss" | "tie" | "none";
};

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

  const ledgerIds = new Set(COMPARATOR_LEDGER.map((entry) => entry.id));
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
      if (id !== undefined && !ledgerIds.has(id)) {
        errors.push(`${prefix}: unknown comparator ${id}`);
      }
      const cell = stringField(value, "cell", prefix, errors);
      if (cell !== undefined) {
        findingCells.add(cell);
      }
      const evidence = stringField(value, "evidence", prefix, errors);
      if (evidence !== undefined && evidence !== "observed" && evidence !== "documented") {
        errors.push(`${prefix}: comparator findings must be observed or documented, not uncovered`);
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
  if (!existsSync(join(root, path))) {
    errors.push(`${prefix}: missing evidence path ${path}`);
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
  readonly root?: string | undefined;
};

type CriterionRow = {
  readonly id: string;
  readonly cell: string;
  readonly metric: string;
  readonly kind: string;
  readonly margin: number | undefined;
  readonly value: unknown;
  readonly tolerance: number | undefined;
  readonly predeclaredWin: boolean;
};

function numericValue(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function compareLockedExecution(
  task: Record<string, unknown>,
  execution: Record<string, unknown>,
  errors: string[],
): void {
  const comparisons = [
    ["id", "scenario", "scenario"],
    ["platform", "platform", "platform"],
    ["viewport", "viewport", "viewport"],
    ["locale", "locale", "locale"],
    ["motion", "motion", "motion"],
  ] as const;
  for (const [lockedField, observedField, name] of comparisons) {
    if (task[lockedField] !== execution[observedField]) {
      errors.push(`[comparison/mismatch-${name}] observed ${name} does not match the locked task`);
    }
  }
  const lockedService = task["service"];
  const observedService = execution["service"];
  if (isRecord(lockedService) && isRecord(observedService)) {
    for (const field of ["latencyMs", "firstResult", "retryResult"]) {
      if (lockedService[field] !== observedService[field]) {
        errors.push(
          `[comparison/mismatch-scenario] observed service ${field} does not match the lock`,
        );
      }
    }
  }
}

function validateCandidateArtifacts(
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
  checkRows(candidate["comparators"], "comparators");
  checkRows(candidate["cellProofs"], "cellProofs");
  for (const field of ["visualReview", "independentRepeat"] as const) {
    const row = candidate[field];
    if (!isRecord(row) || !Array.isArray(row["artifacts"])) {
      continue;
    }
    for (const [index, artifact] of row["artifacts"].entries()) {
      if (typeof artifact === "string") {
        checkEvidenceReference(root, artifact, `candidate.${field}.artifacts[${index}]`, errors);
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
  exactField(input, "schema", "qntx-ui-comparison-proof/v1", "candidate", errors);
  stringField(input, "component", "candidate", errors);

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

  const task = recordField(input, "task", "candidate", errors);
  let repeatCount = 0;
  let primaryMetric: string | undefined;
  let meaningfulMargin: number | undefined;
  const requiredCells = new Set<string>();
  if (task !== undefined) {
    for (const field of [
      "id",
      "source",
      "platform",
      "viewport",
      "locale",
      "motion",
      "saveLabel",
      "cancelLabel",
      "implementationChoice",
      "primaryMetric",
    ]) {
      stringField(task, field, "candidate.task", errors);
    }
    positiveIntegerField(task, "repeatCount", "candidate.task", errors);
    positiveIntegerField(task, "meaningfulMargin", "candidate.task", errors);
    const {
      repeatCount: lockedRepeatCount,
      primaryMetric: lockedPrimaryMetric,
      meaningfulMargin: lockedMargin,
    } = task;
    if (typeof lockedRepeatCount === "number") {
      repeatCount = lockedRepeatCount;
    }
    if (typeof lockedPrimaryMetric === "string") {
      primaryMetric = lockedPrimaryMetric;
    }
    if (typeof lockedMargin === "number") {
      meaningfulMargin = lockedMargin;
    }
    const service = recordField(task, "service", "candidate.task", errors);
    if (service !== undefined) {
      positiveIntegerField(service, "latencyMs", "candidate.task.service", errors);
      stringField(service, "firstResult", "candidate.task.service", errors);
      stringField(service, "retryResult", "candidate.task.service", errors);
    }
    for (const cell of stringArrayField(task, "requiredCells", "candidate.task", errors)) {
      requiredCells.add(cell);
    }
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
    if (task !== undefined) {
      compareLockedExecution(task, execution, errors);
    }
  }

  const { comparators } = input;
  if (!Array.isArray(comparators) || comparators.length === 0) {
    errors.push("[comparison/absent-comparator] candidate proof has no comparator");
  } else {
    let strongest = 0;
    for (const [index, value] of comparators.entries()) {
      const prefix = `candidate.comparators[${index}]`;
      if (!isRecord(value)) {
        errors.push(`${prefix}: expected an object`);
        continue;
      }
      const id = stringField(value, "id", prefix, errors);
      const ledger = COMPARATOR_LEDGER.find((entry) => entry.id === id);
      if (id !== undefined && ledger === undefined) {
        errors.push(`[comparison/absent-comparator] unknown comparator ${id}`);
      }
      const version = stringField(value, "version", prefix, errors);
      if (ledger !== undefined && version !== undefined && version !== ledger.version) {
        errors.push(`${prefix}: version must be pinned to ${ledger.version}`);
      }
      const coverage = stringField(value, "coverage", prefix, errors);
      if (coverage !== undefined && coverage !== "observed") {
        errors.push(`[comparison/uncovered-proof] comparator ${id ?? index} is not observed`);
      }
      if (task !== undefined && value["platform"] !== task["platform"]) {
        errors.push(`[comparison/mismatch-platform] comparator platform does not match the task`);
      }
      stringArrayField(value, "artifacts", prefix, errors);
      if (value["role"] === "strongest-applicable") {
        strongest += 1;
        if (ledger?.access !== "runnable") {
          errors.push(
            `[comparison/absent-comparator] strongest comparator ${id ?? index} is not runnable`,
          );
        }
      }
    }
    if (strongest !== 1) {
      errors.push(
        "[comparison/absent-comparator] exactly one strongest applicable comparator is required",
      );
    }
  }

  const { cellProofs } = input;
  const proofCells = new Map<string, Record<string, unknown>>();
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
        proofCells.set(cell, value);
      }
      const coverage = stringField(value, "coverage", prefix, errors);
      if (coverage === "uncovered") {
        errors.push(`[comparison/uncovered-proof] ${cell ?? index} is uncovered`);
      } else if (coverage !== undefined && coverage !== "observed") {
        errors.push(`[comparison/incomplete-proof] ${cell ?? index} proof is not observed`);
      }
      if (task !== undefined && value["platform"] !== task["platform"]) {
        errors.push(`[comparison/mismatch-platform] proof platform does not match the task`);
      }
      stringArrayField(value, "artifacts", prefix, errors);
    }
  }

  const criteriaInput = input["criteria"];
  const criteria: CriterionRow[] = [];
  let predeclaredWins = 0;
  if (!Array.isArray(criteriaInput) || criteriaInput.length === 0) {
    errors.push("[comparison/incomplete-proof] missing locked criteria");
  } else {
    const ids = new Set<string>();
    for (const [index, value] of criteriaInput.entries()) {
      const prefix = `candidate.criteria[${index}]`;
      if (!isRecord(value)) {
        errors.push(`${prefix}: expected an object`);
        continue;
      }
      const id = stringField(value, "id", prefix, errors) ?? `#${index}`;
      if (ids.has(id)) {
        errors.push(`${prefix}: duplicate criterion ${id}`);
      }
      ids.add(id);
      const cell = stringField(value, "cell", prefix, errors) ?? `#${index}`;
      const metric = stringField(value, "metric", prefix, errors) ?? `#${index}`;
      const kind = stringField(value, "kind", prefix, errors) ?? "unknown";
      if (!CRITERION_KINDS.has(kind)) {
        errors.push(`${prefix}: unknown criterion kind ${kind}`);
      }
      const margin = numericValue(value["margin"]);
      const tolerance = numericValue(value["tolerance"]);
      const criterionValue = value["value"];
      if (kind === "candidate-margin-lower" && (margin === undefined || margin <= 0)) {
        errors.push(`${prefix}: margin must be a positive number`);
      }
      if (
        (kind === "candidate-equals" || kind === "candidate-at-least") &&
        typeof criterionValue !== "number" &&
        typeof criterionValue !== "boolean"
      ) {
        errors.push(`${prefix}: value must be a number or boolean`);
      }
      if (kind === "candidate-not-above-reference" && (tolerance === undefined || tolerance < 0)) {
        errors.push(`${prefix}: tolerance must be a nonnegative number`);
      }
      const predeclaredWin = value["predeclaredWin"] === true;
      if (predeclaredWin) {
        predeclaredWins += 1;
        if (
          kind !== "candidate-margin-lower" ||
          metric !== primaryMetric ||
          margin !== meaningfulMargin
        ) {
          errors.push(
            `${prefix}: predeclared win does not match the locked primary metric and margin`,
          );
        }
      }
      criteria.push({
        id,
        cell,
        metric,
        kind,
        margin,
        value: criterionValue,
        tolerance,
        predeclaredWin,
      });
    }
  }
  if (predeclaredWins !== 1) {
    errors.push("[comparison/incomplete-proof] exactly one predeclared meaningful win is required");
  }
  for (const criterion of criteria) {
    if (!requiredCells.has(criterion.cell)) {
      errors.push(`[comparison/incomplete-proof] criterion cell ${criterion.cell} is not locked`);
    }
    if (!proofCells.has(criterion.cell)) {
      errors.push(`[comparison/incomplete-proof] missing proof for ${criterion.cell}`);
    }
  }
  for (const cell of requiredCells) {
    if (!proofCells.has(cell)) {
      errors.push(`[comparison/incomplete-proof] missing proof for ${cell}`);
    }
  }

  const { runs } = input;
  if (Array.isArray(runs)) {
    if (repeatCount > 0 && runs.length !== repeatCount) {
      errors.push(
        "[comparison/incomplete-proof] raw run count does not match the locked repeat count",
      );
    }
    const repeats = new Set<number>();
    const orders = new Set<string>();
    for (const [runIndex, runValue] of runs.entries()) {
      const prefix = `candidate.runs[${runIndex}]`;
      if (!isRecord(runValue)) {
        errors.push(`${prefix}: expected an object`);
        continue;
      }
      if (typeof runValue["repeat"] === "number" && Number.isInteger(runValue["repeat"])) {
        repeats.add(runValue["repeat"]);
      } else {
        errors.push(`${prefix}: repeat must be an integer`);
      }
      const { order } = runValue;
      if (typeof order !== "string" || !RUN_ORDERS.has(order)) {
        errors.push(`${prefix}: unknown order`);
      } else {
        orders.add(order);
      }
      const candidateSide = runValue["candidate"];
      const referenceSide = runValue["reference"];
      if (!isRecord(candidateSide) || !isRecord(referenceSide)) {
        errors.push(`${prefix}: missing candidate or reference raw observations`);
        continue;
      }
      for (const criterion of criteria) {
        const candidateMetric = candidateSide[criterion.metric];
        const referenceMetric = referenceSide[criterion.metric];
        if (candidateMetric === undefined || referenceMetric === undefined) {
          errors.push(
            `[comparison/incomplete-proof] run ${runIndex + 1} is missing ${criterion.metric}`,
          );
          continue;
        }
        if (criterion.kind === "candidate-equals") {
          if (typeof candidateMetric !== typeof criterion.value) {
            errors.push(`${prefix}: ${criterion.metric} has the wrong type`);
            continue;
          }
          if (candidateMetric !== criterion.value) {
            errors.push(`[comparison/blocker] ${criterion.id} fails in run ${runIndex + 1}`);
          }
          continue;
        }
        const candidateNumber = numericValue(candidateMetric);
        const referenceNumber = numericValue(referenceMetric);
        if (candidateNumber === undefined || referenceNumber === undefined) {
          errors.push(`${prefix}: ${criterion.metric} must be numeric`);
          continue;
        }
        if (criterion.kind === "candidate-at-least") {
          const floor = numericValue(criterion.value);
          if (floor !== undefined && candidateNumber < floor) {
            errors.push(`[comparison/blocker] ${criterion.id} fails in run ${runIndex + 1}`);
          }
        } else if (criterion.kind === "candidate-not-above-reference") {
          const tolerance = criterion.tolerance ?? 0;
          if (candidateNumber > referenceNumber + tolerance) {
            errors.push(`[comparison/regression] ${criterion.id} regresses in run ${runIndex + 1}`);
          }
        } else if (criterion.kind === "candidate-margin-lower") {
          const margin = criterion.margin ?? 0;
          if (candidateNumber > referenceNumber - margin) {
            errors.push(
              `[comparison/tie] ${criterion.id} has no predeclared meaningful win in run ${runIndex + 1}`,
            );
          }
        }
      }
    }
    for (const order of RUN_ORDERS) {
      if (!orders.has(order)) {
        errors.push(
          "[comparison/unswapped-visual-review] raw runs do not reverse implementation order",
        );
      }
    }
    if (repeatCount > 0 && repeats.size !== repeatCount) {
      errors.push("[comparison/incomplete-proof] repeat numbers are missing or duplicated");
    }
  } else {
    errors.push("[comparison/incomplete-proof] missing raw paired runs");
  }

  const visualReview = recordField(input, "visualReview", "candidate", errors);
  if (visualReview !== undefined) {
    if (visualReview["blinded"] !== true) {
      errors.push("[comparison/unblinded-visual-review] visual review is not blinded");
    }
    if (visualReview["orderSwapped"] !== true) {
      errors.push("[comparison/unswapped-visual-review] visual review order is not swapped");
    }
    const labels = new Set(
      stringArrayField(visualReview, "labelsAfterReview", "candidate.visualReview", errors),
    );
    for (const label of ["old", "new", "reference"]) {
      if (!labels.has(label)) {
        errors.push(`candidate.visualReview: missing ${label} label`);
      }
    }
    stringArrayField(visualReview, "artifacts", "candidate.visualReview", errors);
  }

  const { independentRepeat } = input;
  if (isRecord(independentRepeat)) {
    if (
      independentRepeat["performed"] !== true ||
      independentRepeat["result"] !== "reproduced" ||
      independentRepeat["runs"] !== repeatCount ||
      independentRepeat["head"] !== subjectHead
    ) {
      errors.push(
        "[comparison/independent-repeat] independent repeat is missing or not reproduced",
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

  if (options.root !== undefined) {
    validateCandidateArtifacts(input, options.root, errors);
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
): Record<string, unknown> | undefined {
  let current = root;
  for (const part of path.slice(0, -1)) {
    const next = current[part];
    if (!isRecord(next)) {
      return undefined;
    }
    current = next;
  }
  return current;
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

export function validateCandidateGateFixtures(input: unknown, root?: string): string[] {
  const errors: string[] = [];
  if (!isRecord(input)) {
    return ["[comparison/malformed-record] candidate gate fixtures: expected an object"];
  }
  exactField(input, "schema", "qntx-ui-candidate-gate-fixtures/v1", "candidate fixtures", errors);
  exactField(input, "date", "2026-12-25", "candidate fixtures", errors);
  const trustedHead = stringField(input, "trustedHead", "candidate fixtures", errors);
  if (trustedHead === undefined || !COMMIT_SHA.test(trustedHead)) {
    errors.push("candidate fixtures: trustedHead must be a full lowercase commit SHA");
    return errors;
  }
  const { positive } = input;
  const positiveErrors = validateCandidateProof(positive, { trustedHead, root });
  for (const error of positiveErrors) {
    errors.push(`positive fixture: ${error}`);
  }
  const { negatives } = input;
  if (!isRecord(negatives)) {
    errors.push("candidate fixtures: missing negatives");
    return errors;
  }
  for (const name of REQUIRED_NEGATIVE_FIXTURES) {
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
    if (validateCandidateProof(candidate, { trustedHead, root }).length === 0) {
      errors.push(`candidate fixtures: negative ${name} passed`);
    }
  }
  return errors;
}

function readJsonFile(
  root: string,
  relativePath: string,
): { readonly value?: unknown; readonly errors: string[] } {
  let text: string;
  try {
    text = readFileSync(join(root, relativePath), "utf8");
  } catch {
    return { errors: [`[comparison/missing-file] ${relativePath}`] };
  }
  try {
    const value: unknown = JSON.parse(text);
    return { value, errors: [] };
  } catch {
    return { errors: [`[comparison/malformed-json] ${relativePath}`] };
  }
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
    execFileSync("git", ["cat-file", "-e", `${head}^{commit}`], { cwd: root, stdio: "ignore" });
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
  const tracked = candidateArtifactTracked(root, artifactPath);
  if (tracked === undefined) {
    return ["[comparison/unreadable-git] candidate artifact tracking is not readable"];
  }
  if (tracked) {
    return [`[comparison/tracked-candidate] candidate artifact must be untracked: ${artifactPath}`];
  }
  const absolute = resolve(root, artifactPath);
  let text: string;
  try {
    text = readFileSync(absolute, "utf8");
  } catch {
    return [`[comparison/missing-file] candidate artifact ${artifactPath}`];
  }
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return [`[comparison/malformed-json] candidate artifact ${artifactPath}`];
  }
  return validateCandidateProof(value, { trustedHead, root });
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
