import { readFileSync } from "node:fs";

import { expect, it } from "vite-plus/test";

import {
  validateButtonBaselineStudy,
  validateComparatorLedger,
  validateCoverageOutcomes,
} from "./check-comparison";
import { COMPARATOR_LEDGER } from "./comparator-ledger";

it("validates comparator ledger metadata, license restrictions, exclusions and uncovered cells", () => {
  expect(validateComparatorLedger(COMPARATOR_LEDGER)).toStrictEqual([]);

  const missing = COMPARATOR_LEDGER.map((entry) => ({ ...entry }));
  const [first] = missing;
  if (first === undefined) {
    throw new Error("comparator ledger is empty");
  }
  Reflect.deleteProperty(first, "version");
  expect(validateComparatorLedger(missing).join("\n")).toMatch(/version/);

  const unreasoned = COMPARATOR_LEDGER.map((entry) => ({ ...entry }));
  const polaris = unreasoned.find((entry) => entry.id === "shopify-polaris");
  if (polaris === undefined) {
    throw new Error("ledger is missing shopify-polaris");
  }
  Reflect.set(polaris, "access", "excluded");
  Reflect.set(polaris, "accessReason", "");
  expect(validateComparatorLedger(unreasoned).join("\n")).toMatch(/exclusion/);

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

  const nativeMeasured = readStudy();
  const { platforms } = nativeMeasured;
  if (!Array.isArray(platforms)) {
    throw new TypeError("platforms is not an array");
  }
  const ios = platforms.find((value) => isRecord(value) && value["platform"] === "ios");
  requiredRecord(ios, "ios platform")["status"] = "measured";
  expect(validateButtonBaselineStudy(nativeMeasured).join("\n")).toMatch(/ios.*uncovered/);
});
