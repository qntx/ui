import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vite-plus/test";

describe("repo:lint", () => {
  it("runs the compiled-output contract after building the package", () => {
    const config = readFileSync(join(import.meta.dirname, "..", "vite.config.ts"), "utf8");
    const task = /"repo:lint": \{([\s\S]*?)\n {6}\}/u.exec(config)?.[1];
    expect(task).toContain("bun tools/check-compiled-output.ts");
    expect(task).toContain('dependsOn: ["@qntx/ui#build"]');
  });

  it("runs the packed-inventory tests after building the emoji package", () => {
    const config = readFileSync(join(import.meta.dirname, "..", "vite.config.ts"), "utf8");
    const task = /"repo:test": \{([\s\S]*?)\n {6}\}/u.exec(config)?.[1];
    expect(task).toContain('dependsOn: ["@qntx/ui#build", "@qntx/ui-emoji#build"]');
  });
});
