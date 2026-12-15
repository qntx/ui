import { describe, expect, it } from "vite-plus/test";

import { entriesFromExports, slugOf } from "./check-api.ts";

describe("entriesFromExports", () => {
  it("separates nested browser and react-native type branches", () => {
    const entries = entriesFromExports(
      {
        ".": {
          browser: { types: "./dist/web/index.d.mts", default: "./dist/web/index.mjs" },
          "react-native": { types: "./dist/native/index.d.ts", default: "./dist/native/index.js" },
          default: { types: "./dist/web/index.d.mts", default: "./dist/web/index.mjs" },
        },
      },
      process.cwd(),
    );
    expect(entries.map((entry) => entry.slug).toSorted()).toStrictEqual([
      "index.native",
      "index.web",
    ]);
  });

  it("slugs wildcard testing entries", () => {
    expect(slugOf("./testing/*")).toBe("testing-wildcard");
  });
});
