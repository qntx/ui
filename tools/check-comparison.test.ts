import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { expect, it } from "vite-plus/test";

import {
  NEGATIVE_FIXTURE_CASES,
  checkCandidateArtifact,
  checkEvidenceHeads,
  checkObservationsBinding,
  validateButtonBaselineStudy,
  validateCandidateGateFixtures,
  validateCandidateProof,
  materializeCandidateFixture,
  validateComparatorLedger,
  validateCoverageOutcomes,
} from "./check-comparison";
import { COMPARATOR_LEDGER } from "./comparator-ledger";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const readStudy = (): Record<string, unknown> => {
  const parsed: unknown = JSON.parse(
    readFileSync(new URL("../evidence/comparisons/button-baseline.json", import.meta.url), "utf8"),
  );
  if (!isRecord(parsed)) {
    throw new Error("button baseline evidence is not an object");
  }
  return structuredClone(parsed);
};
const requiredRecord = (value: unknown, name: string): Record<string, unknown> => {
  if (!isRecord(value)) {
    throw new Error(`${name} is not an object`);
  }
  return value;
};

it("validates comparator ledger metadata, license restrictions, exclusions and uncovered cells", () => {
  expect(validateComparatorLedger(COMPARATOR_LEDGER)).toStrictEqual([]);
  for (const finding of [
    { id: "tailwind-plus", cell: "pending-focus", evidence: "observed" },
    { id: "base-ui", cell: "announcements", evidence: "documented" },
    { id: "base-ui", cell: "keyboard", evidence: "observed" },
    { id: "base-ui", cell: "unknown", evidence: "documented" },
  ]) {
    const study = readStudy();
    const rows = study["comparatorFindings"];
    if (!Array.isArray(rows)) {
      throw new TypeError("missing findings");
    }
    rows.push({ ...finding, finding: "unsupported claim", strongestResult: "unsupported result" });
    expect
      .soft(validateButtonBaselineStudy(study).join("\n"))
      .toContain(`${finding.id}/${finding.cell}`);
  }

  const missing = COMPARATOR_LEDGER.map((entry) => ({ ...entry }));
  const [first] = missing;
  if (first === undefined) {
    throw new Error("comparator ledger is empty");
  }
  Reflect.deleteProperty(first, "version");
  expect(validateComparatorLedger(missing).join("\n")).toMatch(/version/);

  const wrongDate = COMPARATOR_LEDGER.map((entry) => ({ ...entry }));
  const [dated] = wrongDate;
  if (dated === undefined) {
    throw new Error("comparator ledger is empty");
  }
  Reflect.set(dated, "date", "2026-12-24");
  expect(validateComparatorLedger(wrongDate).join("\n")).toMatch(/2026-12-25/);

  const unreasoned = COMPARATOR_LEDGER.map((entry) => ({ ...entry }));
  const polaris = unreasoned.find((entry) => entry.id === "shopify-polaris");
  if (polaris === undefined) {
    throw new Error("ledger is missing shopify-polaris");
  }
  Reflect.set(polaris, "access", "excluded");
  Reflect.set(polaris, "accessReason", "");
  expect(validateComparatorLedger(unreasoned).join("\n")).toMatch(/exclusion/);

  const openLicensed = COMPARATOR_LEDGER.map((entry) => ({ ...entry }));
  const primevue = openLicensed.find((entry) => entry.id === "primevue");
  if (primevue === undefined) {
    throw new Error("ledger is missing primevue");
  }
  Reflect.set(primevue, "license", { ...primevue.license, status: "open" });
  expect(validateComparatorLedger(openLicensed).join("\n")).toMatch(/license restriction/);

  for (const status of ["restricted", "commercial", "unverified"] as const) {
    const elevated = COMPARATOR_LEDGER.map((entry) => ({ ...entry }));
    const target = elevated.find((entry) => entry.id === "primevue");
    if (target === undefined) {
      throw new Error("ledger is missing primevue");
    }
    Reflect.set(target, "license", { ...target.license, status });
    Reflect.set(target, "access", "runnable");
    Reflect.deleteProperty(target, "accessReason");
    expect(validateComparatorLedger(elevated).join("\n")).toMatch(
      new RegExp(`${status} license cannot be a runnable comparator`),
    );
  }

  expect(
    validateCoverageOutcomes([
      { cell: "pending-focus", coverage: "uncovered", outcome: "win" },
    ]).join("\n"),
  ).toMatch(/uncovered.*win/);
});

it("validates Button baseline study and preserves adverse findings without claiming candidate pass", () => {
  expect(validateButtonBaselineStudy(readStudy())).toStrictEqual([]);

  for (const cell of ["press-feedback", "long-text", "target-size", "cancellation"]) {
    const study = readStudy();
    const rows = study["currentBehavior"];
    if (!Array.isArray(rows)) {
      throw new TypeError("missing behavior");
    }
    const row = requiredRecord(
      rows.find((r) => isRecord(r) && r["cell"] === cell),
      cell,
    );
    row["outcome"] = "win";
    delete row["loss"];
    expect.soft(validateButtonBaselineStudy(study).join("\n")).toMatch(/unpaired/);
    study["currentBehavior"] = rows.filter((r) => r !== row);
    expect
      .soft(validateButtonBaselineStudy(study).join("\n"))
      .toContain(`missing behavior for ${cell}`);
  }
  const passing = readStudy();
  requiredRecord(passing["verdict"], "verdict")["candidatePass"] = true;
  expect(validateButtonBaselineStudy(passing).join("\n")).toMatch(/candidate pass/);

  const unrecordedLoss = readStudy();
  const behavior = unrecordedLoss["currentBehavior"];
  if (!Array.isArray(behavior)) {
    throw new TypeError("currentBehavior is not an array");
  }
  const loss = behavior.find((value) => isRecord(value) && value["outcome"] === "loss");
  requiredRecord(loss, "loss row")["loss"] = "";
  expect(validateButtonBaselineStudy(unrecordedLoss).join("\n")).toMatch(/loss/);

  const missingComparator = readStudy();
  const { comparatorFindings } = missingComparator;
  if (!Array.isArray(comparatorFindings)) {
    throw new TypeError("comparatorFindings is not an array");
  }
  missingComparator["comparatorFindings"] = comparatorFindings.filter(
    (value) => !isRecord(value) || value["cell"] !== "cancellation",
  );
  expect(validateButtonBaselineStudy(missingComparator).join("\n")).toMatch(
    /missing comparator finding for cancellation/,
  );

  const nativeMeasured = readStudy();
  const { platforms } = nativeMeasured;
  if (!Array.isArray(platforms)) {
    throw new TypeError("platforms is not an array");
  }
  const ios = platforms.find((value) => isRecord(value) && value["platform"] === "ios");
  requiredRecord(ios, "ios platform")["status"] = "measured";
  expect(validateButtonBaselineStudy(nativeMeasured).join("\n")).toMatch(/ios.*uncovered/);

  const lockCriteria = (study: Record<string, unknown>): unknown[] => {
    const lock = requiredRecord(study["lock"], "lock");
    const { criteria } = lock;
    if (!Array.isArray(criteria)) {
      throw new TypeError("lock criteria are not an array");
    }
    return criteria;
  };
  const criterionById = (study: Record<string, unknown>, id: string): Record<string, unknown> => {
    const criterion = lockCriteria(study).find((value) => isRecord(value) && value["id"] === id);
    return requiredRecord(criterion, `criterion ${id}`);
  };

  const booleanFloor = readStudy();
  criterionById(booleanFloor, "target-width-floor")["value"] = true;
  expect(validateButtonBaselineStudy(booleanFloor).join("\n")).toMatch(/numeric floor/);

  const unboundComparative = readStudy();
  Reflect.deleteProperty(
    criterionById(unboundComparative, "no-added-navigation-cost"),
    "comparator",
  );
  expect(validateButtonBaselineStudy(unboundComparative).join("\n")).toMatch(
    /comparative criterion must bind/,
  );

  const absoluteBound = readStudy();
  criterionById(absoluteBound, "target-width-floor")["comparator"] = "react-aria-components";
  expect(validateButtonBaselineStudy(absoluteBound).join("\n")).toMatch(
    /absolute criterion cannot bind/,
  );

  const uncoveredBinding = readStudy();
  criterionById(uncoveredBinding, "no-added-navigation-cost")["comparator"] = "daisyui";
  expect(validateButtonBaselineStudy(uncoveredBinding).join("\n")).toMatch(/daisyui/);

  const noWin = readStudy();
  criterionById(noWin, "meaningful-recovery-win")["predeclaredWin"] = false;
  expect(validateButtonBaselineStudy(noWin).join("\n")).toMatch(
    /exactly one predeclared meaningful win/,
  );

  const wrongWinMargin = readStudy();
  criterionById(wrongWinMargin, "meaningful-recovery-win")["margin"] = 2;
  expect(validateButtonBaselineStudy(wrongWinMargin).join("\n")).toMatch(
    /locked primary metric at the locked meaningful margin/,
  );
});

it("binds baseline evidence and observations to the pinned implementation", () => {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const rows = (study: Record<string, unknown>): unknown[] => {
    const behavior = study["currentBehavior"];
    if (!Array.isArray(behavior)) {
      throw new TypeError("currentBehavior is not an array");
    }
    return behavior;
  };
  const evidenceRows = (study: Record<string, unknown>): unknown[] => {
    const { evidence } = study;
    if (!Array.isArray(evidence)) {
      throw new TypeError("evidence is not an array");
    }
    return evidence;
  };

  const study = readStudy();
  expect(checkEvidenceHeads(root, study)).toStrictEqual([]);
  expect(checkObservationsBinding(root, study)).toStrictEqual([]);

  // Substituting unrelated evidence: a readable commit that does not observe the pinned implementation.
  const unrelated = readStudy();
  const [first] = evidenceRows(unrelated);
  if (!isRecord(first)) {
    throw new Error("evidence row is not an object");
  }
  first["head"] = "b83d16e99c2bbafe0f642a0fdf101374badbe60c";
  expect(checkEvidenceHeads(root, unrelated).join("\n")).toMatch(/unrelated-evidence/);

  // Forty zeros pass the SHA shape but are not a readable commit.
  const zeros = readStudy();
  const [zerosFirst] = evidenceRows(zeros);
  if (!isRecord(zerosFirst)) {
    throw new Error("evidence row is not an object");
  }
  zerosFirst["head"] = "0000000000000000000000000000000000000000";
  expect(checkEvidenceHeads(root, zeros).join("\n")).toMatch(/not a readable commit/);

  // A behavior row whose metrics do not match the recorded observations is not derived evidence.
  const tampered = readStudy();
  const pendingRow = rows(tampered).find((row) => isRecord(row) && row["cell"] === "pending-focus");
  if (!isRecord(pendingRow) || !isRecord(pendingRow["metrics"])) {
    throw new Error("pending-focus row has no metrics");
  }
  pendingRow["metrics"]["recoveryActions"] = 0;
  expect(checkObservationsBinding(root, tampered).join("\n")).toMatch(/derived-conclusion/);
});

it("passes valid candidate proof and fails closed across the named negative gate cases", () => {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const parsed: unknown = JSON.parse(
    readFileSync(
      new URL("../evidence/comparisons/candidate-gate-fixtures.json", import.meta.url),
      "utf8",
    ),
  );
  if (!isRecord(parsed)) {
    throw new Error("candidate gate fixtures are not an object");
  }
  const fixtures = structuredClone(parsed);
  expect(validateCandidateGateFixtures(fixtures, root)).toStrictEqual([]);

  const { positive } = fixtures;
  const { trustedHead } = fixtures;
  if (typeof trustedHead !== "string") {
    throw new TypeError("fixture trustedHead is not a string");
  }
  expect(validateCandidateProof(positive, { trustedHead, root })).toStrictEqual([]);

  const { negatives } = fixtures;
  if (!isRecord(negatives)) {
    throw new Error("negative fixtures are not an object");
  }
  const cases = NEGATIVE_FIXTURE_CASES;
  for (const [name, pattern] of cases) {
    const mutation = negatives[name];
    if (mutation === undefined) {
      throw new Error(`missing negative fixture ${name}`);
    }
    const candidate = materializeCandidateFixture(positive, mutation);
    if (candidate === undefined) {
      throw new Error(`invalid negative fixture ${name}`);
    }
    expect(validateCandidateProof(candidate, { trustedHead, root }).join("\n")).toMatch(pattern);
  }

  const checkoutHead = execFileSync("git", ["rev-parse", "HEAD"], {
    cwd: root,
    encoding: "utf8",
  }).trim();
  expect(checkCandidateArtifact(root, "missing-candidate.json", checkoutHead).join("\n")).toMatch(
    /missing-file/,
  );
  expect(checkCandidateArtifact(root, "missing-candidate.json", trustedHead).join("\n")).toMatch(
    /stale-head/,
  );
  const temporary = mkdtempSync(join(tmpdir(), "ui-candidate-gate-"));
  const malformed = join(temporary, "malformed.json");
  writeFileSync(malformed, "{");
  expect(checkCandidateArtifact(root, malformed, checkoutHead).join("\n")).toMatch(
    /malformed-json/,
  );
  const artifact = join(temporary, "candidate.json");
  const checkoutCandidate = materializeCandidateFixture(positive, {
    op: "set",
    path: ["subject", "head"],
    value: checkoutHead,
  });
  if (!isRecord(checkoutCandidate)) {
    throw new Error("checkout candidate mutation failed");
  }
  for (const mutation of [
    { op: "set", path: ["visualReview", "reviewedHead"], value: checkoutHead },
    { op: "set", path: ["independentRepeat", "head"], value: checkoutHead },
  ]) {
    const mutated = materializeCandidateFixture(checkoutCandidate, mutation);
    if (!isRecord(mutated)) {
      throw new Error("checkout candidate mutation failed");
    }
    Object.assign(checkoutCandidate, mutated);
  }
  writeFileSync(artifact, JSON.stringify(checkoutCandidate));
  expect(checkCandidateArtifact(root, artifact, checkoutHead)).toStrictEqual([]);
  expect(
    checkCandidateArtifact(root, artifact, "0000000000000000000000000000000000000000").join("\n"),
  ).toMatch(/unreadable-git/);
  expect(
    checkCandidateArtifact(root, "evidence/comparisons/button-baseline.json", checkoutHead).join(
      "\n",
    ),
  ).toMatch(/tracked-candidate/);
});
