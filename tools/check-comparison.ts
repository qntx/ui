import { join } from "node:path";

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
    if (typeof outcome !== "string" || !new Set(["win", "loss", "tie", "none"]).has(outcome)) {
      errors.push(`${cell}: unknown outcome`);
    }
    if (coverage === "uncovered" && outcome === "win") {
      errors.push(`${cell}: uncovered evidence cannot be recorded as a win`);
    }
  }
  return errors;
}

export function checkComparison(root: string): string[] {
  void root;
  return validateComparatorLedger(COMPARATOR_LEDGER);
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
