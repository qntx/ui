import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";

import { COMPARATOR_LEDGER } from "./comparator-ledger";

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
    if (date !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      errors.push(`${item}: date must use YYYY-MM-DD`);
    }
    httpsField(value, "url", item, errors);

    const { license } = value;
    if (isRecord(license)) {
      const status = stringField(license, "status", `${item}.license`, errors);
      if (status !== undefined && !LICENSE_STATUS.has(status)) {
        errors.push(`${item}.license: unknown status ${status}`);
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
      stringField(value, "cell", prefix, errors);
      const evidence = stringField(value, "evidence", prefix, errors);
      if (evidence !== undefined && evidence !== "observed" && evidence !== "documented") {
        errors.push(`${prefix}: comparator findings must be observed or documented, not uncovered`);
      }
      stringField(value, "finding", prefix, errors);
      stringField(value, "strongestResult", prefix, errors);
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

function readBaselineStudy(root: string): { readonly value?: unknown; readonly errors: string[] } {
  const path = join(root, BASELINE_RELATIVE_PATH);
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch {
    return { errors: [`[comparison/missing-file] ${BASELINE_RELATIVE_PATH}`] };
  }
  try {
    const value: unknown = JSON.parse(text);
    return { value, errors: [] };
  } catch {
    return { errors: [`[comparison/malformed-json] ${BASELINE_RELATIVE_PATH}`] };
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

export function checkComparison(root: string): string[] {
  const errors = validateComparatorLedger(COMPARATOR_LEDGER);
  const study = readBaselineStudy(root);
  errors.push(...study.errors);
  if (study.value !== undefined) {
    errors.push(
      ...validateButtonBaselineStudy(study.value),
      ...checkEvidenceReferences(root, study.value),
      ...checkCommitExists(root, study.value),
    );
  }
  return errors;
}

if (import.meta.main) {
  const errors = checkComparison(join(import.meta.dirname, ".."));
  for (const error of errors) {
    console.error(error);
  }
  if (errors.length > 0) {
    process.exit(1);
  }
  console.log(`Comparison evidence passed for ${COMPARATOR_LEDGER.length} comparator entries`);
}
