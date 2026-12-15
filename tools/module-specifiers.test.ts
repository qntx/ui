import { describe, expect, it } from "vite-plus/test";

import { scanModuleSpecifiers } from "./module-specifiers.ts";

describe("scanModuleSpecifiers", () => {
  it("collects static imports, re-exports, dynamic imports and requires", () => {
    const rows = scanModuleSpecifiers(
      "x.ts",
      [
        'import type { Type } from "type-only";',
        'import "side-effect";',
        'import { value } from "static";',
        'export { View } from "reexport";',
        'export * from "star";',
        'const lazy = import("dynamic");',
        "const template = import(`template`);",
        'const cjs = require("required");',
      ].join("\n"),
    );
    expect(rows.map((row) => [row.spec, row.kind])).toStrictEqual([
      ["type-only", "import"],
      ["side-effect", "import"],
      ["static", "import"],
      ["reexport", "export"],
      ["star", "export"],
      ["dynamic", "dynamic-import"],
      ["template", "dynamic-import"],
      ["required", "require"],
    ]);
    expect(rows[0]?.typeOnly).toBe(true);
    expect(rows[3]?.names).toStrictEqual(["View"]);
  });

  it("ignores comments, member requires and non-literal specifiers", () => {
    const dollar = "$";
    const rows = scanModuleSpecifiers(
      "x.js",
      [
        '// import "comment";',
        '/* export { x } from "block"; */',
        'object.require("member");',
        "require(name);",
        `import(\`dynamic-${dollar}{name}\`);`,
      ].join("\n"),
    );
    expect(rows).toStrictEqual([]);
  });
});
