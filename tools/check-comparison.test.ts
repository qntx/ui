import { expect, it } from "vite-plus/test";

import { validateComparatorLedger, validateCoverageOutcomes } from "./check-comparison";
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
