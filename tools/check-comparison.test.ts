import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { expect, it } from "vite-plus/test";

import {
  checkCandidateArtifact,
  validateButtonBaselineStudy,
  validateCandidateGateFixtures,
  validateCandidateProof,
  materializeCandidateFixture,
  validateComparatorLedger,
  validateCoverageOutcomes,
} from "./check-comparison";
import { COMPARATOR_LEDGER } from "./comparator-ledger";

const isRecordValue = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

it("validates comparator ledger metadata, license restrictions, exclusions and uncovered cells", () => {
  expect(validateComparatorLedger(COMPARATOR_LEDGER)).toStrictEqual([]);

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

  expect(
    validateCoverageOutcomes([
      { cell: "pending-focus", coverage: "uncovered", outcome: "win" },
    ]).join("\n"),
  ).toMatch(/uncovered.*win/);
});

it("validates Button baseline study and preserves adverse findings without claiming candidate pass", () => {
  const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value);
  const readStudy = (): Record<string, unknown> => {
    const parsed: unknown = JSON.parse(
      readFileSync(
        new URL("../evidence/comparisons/button-baseline.json", import.meta.url),
        "utf8",
      ),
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

  expect(validateButtonBaselineStudy(readStudy())).toStrictEqual([]);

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
});

it("passes valid candidate proof and fails closed across the named negative gate cases", () => {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const parsed: unknown = JSON.parse(
    readFileSync(
      new URL("../evidence/comparisons/candidate-gate-fixtures.json", import.meta.url),
      "utf8",
    ),
  );
  if (!isRecordValue(parsed)) {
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
  if (!isRecordValue(negatives)) {
    throw new Error("negative fixtures are not an object");
  }
  const cases: ReadonlyArray<readonly [string, RegExp]> = [
    ["absent-comparator", /absent-comparator/],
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
    ["unblinded-visual-review", /unblinded/],
    ["unswapped-visual-review", /unswapped/],
    ["missing-independent-repeat", /independent-repeat/],
    ["unreviewed-state", /unreviewed/],
  ];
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

  expect(checkCandidateArtifact(root, "missing-candidate.json", trustedHead).join("\n")).toMatch(
    /missing-file/,
  );
  const temporary = mkdtempSync(join(tmpdir(), "ui-candidate-gate-"));
  const malformed = join(temporary, "malformed.json");
  writeFileSync(malformed, "{");
  expect(checkCandidateArtifact(root, malformed, trustedHead).join("\n")).toMatch(/malformed-json/);
  const artifact = join(temporary, "candidate.json");
  writeFileSync(artifact, JSON.stringify(positive));
  expect(checkCandidateArtifact(root, artifact, trustedHead)).toStrictEqual([]);
  expect(
    checkCandidateArtifact(root, artifact, "0000000000000000000000000000000000000000").join("\n"),
  ).toMatch(/unreadable-git/);
  expect(
    checkCandidateArtifact(root, "evidence/comparisons/button-baseline.json", trustedHead).join(
      "\n",
    ),
  ).toMatch(/tracked-candidate/);
});
