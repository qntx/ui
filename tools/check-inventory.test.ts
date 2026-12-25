import { join } from "node:path";

import { expect, it } from "vite-plus/test";

import { readInventorySources, validateInventory } from "./check-inventory";
import { componentInventory } from "./component-inventory";

const root = join(import.meta.dirname, "..");

it("partitions exports, planned, outgoing and deferred items and rejects omitted, duplicate or orphan entries", () => {
  const sources = readInventorySources(root);
  expect(validateInventory(sources, componentInventory)).toStrictEqual([]);

  const [first] = componentInventory;
  if (first === undefined) {
    throw new Error("component inventory is empty");
  }

  const wrongPlatforms = componentInventory.map((item) =>
    item.name === "NumericKeypad" ? { ...item, platforms: ["ios", "android"] as const } : item,
  );
  expect(validateInventory(sources, wrongPlatforms).join("\n")).toMatch(
    /NumericKeypad.*platforms do not match specimen/,
  );

  const omitted = componentInventory.filter((item) => item.name !== "Button");
  expect(validateInventory(sources, omitted).join("\n")).toMatch(/Button.*omitted/);

  const duplicated = [...componentInventory, first];
  expect(validateInventory(sources, duplicated).join("\n")).toMatch(
    new RegExp(`${first.name}.*duplicate`),
  );

  const orphan = [...componentInventory, { ...first, name: "OrphanControl" }];
  expect(validateInventory(sources, orphan).join("\n")).toMatch(/OrphanControl.*orphan/);

  const withoutPlanned = {
    ...sources,
    r6: sources.r6.filter((name) => name !== "Toggle"),
  };
  expect(validateInventory(withoutPlanned, componentInventory).join("\n")).toMatch(
    /Toggle.*orphan/,
  );

  const withoutOutgoing = {
    ...sources,
    outgoing: sources.outgoing.filter((name) => name !== "AddressText"),
  };
  expect(validateInventory(withoutOutgoing, componentInventory).join("\n")).toMatch(
    /AddressText.*outgoing/,
  );

  const withoutDeferred = {
    ...sources,
    deferred: sources.deferred.filter((name) => name !== "DataTable"),
  };
  expect(validateInventory(withoutDeferred, componentInventory).join("\n")).toMatch(
    /DataTable.*deferred/,
  );
});
